"""
Locust load test for the e-commerce platform.

Usage:
  locust -f locustfile.py --host=http://localhost:8000
  locust -f locustfile.py --headless -u 100 -r 10 --run-time 5m --html=report.html
"""

from __future__ import annotations

import random
import threading

from locust import HttpUser, TaskSet, between, events, task


USER_POOL_SIZE = 500
USER_PASSWORD = "test123"
_tokens: dict[str, str] = {}
_token_lock = threading.Lock()
_user_counter = 0
_user_counter_lock = threading.Lock()


def _next_user_idx() -> int:
    global _user_counter
    with _user_counter_lock:
        idx = _user_counter % USER_POOL_SIZE
        _user_counter += 1
        return idx


def _user_email(idx: int) -> str:
    return f"lt_{idx}@t.com"


def _response_detail(resp) -> str:
    try:
        data = resp.json()
    except Exception:
        return (resp.text or "").strip()[:200]
    if isinstance(data, dict):
        detail = data.get("detail")
        if detail is not None:
            return str(detail)
    return str(data)[:200]


def _is_flash_sale_product(item: dict) -> bool:
    try:
        discount = item.get("discount_price")
        price = item.get("price")
        stock = int(item.get("stock") or 0)
        return discount is not None and price is not None and float(discount) < float(price) and stock > 0
    except Exception:
        return False


def _clear_cart(client, headers: dict, tag: str) -> None:
    client.delete("/api/v1/cart", headers=headers, name=f"{tag} 清空购物车")


def register_and_login(client, email: str, tag: str = "") -> str | None:
    username = email.split("@")[0]

    with _token_lock:
        if email in _tokens:
            return _tokens[email]

    r = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": USER_PASSWORD},
        name=f"{tag}登录",
    )

    if r.status_code != 200:
        r = client.post(
            "/api/v1/auth/register/email",
            json={"username": username, "email": email, "password": USER_PASSWORD},
            name=f"{tag}注册",
        )
        if r.status_code not in (200, 201, 409):
            return None

        r = client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": USER_PASSWORD},
            name=f"{tag}登录",
        )
        if r.status_code != 200:
            return None

    token = r.json().get("access_token")
    if token:
        with _token_lock:
            _tokens[email] = token
    return token


def get_auth_headers(client, user_idx: int, tag: str = "") -> dict:
    email = _user_email(user_idx)
    token = register_and_login(client, email, tag)
    if token:
        return {"Authorization": f"Bearer {token}"}
    return {}


class BrowseTasks(TaskSet):
    @task(3)
    def list_products(self):
        r = self.client.get("/api/v1/products", params={"page_size": 20}, name="商品列表")
        if r.status_code == 200 and r.json().get("items"):
            pid = random.choice(r.json()["items"])["id"]
            self.client.get(f"/api/v1/products/{pid}", name="商品详情")

    @task(2)
    def hot(self):
        self.client.get("/api/v1/products/hot", name="热卖商品")

    @task(2)
    def categories(self):
        self.client.get("/api/v1/categories", name="分类树")

    @task(1)
    def search(self):
        kw = random.choice(["手机", "笔记本", "耳机", "衣服"])
        self.client.get("/api/v1/products", params={"keyword": kw, "page_size": 10}, name="搜索商品")

    @task(1)
    def health(self):
        self.client.get("/health", name="健康检查")


class AnonymousUser(HttpUser):
    weight = 50
    wait_time = between(1, 3)
    tasks = [BrowseTasks]


class OrderTasks(TaskSet):
    def on_start(self):
        self._user_idx = _next_user_idx()
        self.headers = get_auth_headers(self.client, self._user_idx, "[下单]")

    @task
    def checkout(self):
        if not self.headers:
            return

        # 清空购物车，避免上次失败残留
        _clear_cart(self.client, self.headers, "[下单]")

        r = self.client.get("/api/v1/products?page_size=20", name="[下单] 商品列表")
        if r.status_code != 200:
            return

        items = [p for p in r.json().get("items", []) if not _is_flash_sale_product(p) and int(p.get("stock", 0)) > 0]
        if not items:
            return

        added = 0
        for p in random.sample(items, min(2, len(items))):
            with self.client.post(
                "/api/v1/cart/items",
                json={"product_id": p["id"], "quantity": random.randint(1, 2)},
                headers=self.headers,
                name="[下单] 加购",
                catch_response=True,
            ) as cart_resp:
                if cart_resp.status_code == 201:
                    added += 1
                else:
                    cart_resp.failure(f"add cart failed: {cart_resp.status_code} {_response_detail(cart_resp)}")

        if added == 0:
            return

        r = self.client.post(
            "/api/v1/orders",
            json={
                "address_snapshot": {
                    "name": "压测用户",
                    "phone": "13800000000",
                    "address": "浙江省杭州市西湖区测试街道999号",
                },
            },
            headers=self.headers,
            name="[下单] 创建订单",
        )

        if r.status_code != 201:
            _clear_cart(self.client, self.headers, "[下单]")
            return

        order = r.json()
        rp = self.client.post(
            "/api/v1/payments",
            json={"order_id": order["id"], "method": "mock"},
            headers=self.headers,
            name="[下单] 创建支付",
        )

        if rp.status_code == 201:
            payment_no = rp.json()["payment_no"]
            self.client.post(
                "/api/v1/payments/mock/callback",
                json={"payment_no": payment_no},
                name="[下单] 模拟回调",
            )


class OrderUser(HttpUser):
    weight = 25
    wait_time = between(2, 5)
    tasks = [OrderTasks]


class FlashSaleTasks(TaskSet):
    def on_start(self):
        self._user_idx = _next_user_idx()
        self.headers = get_auth_headers(self.client, self._user_idx, "[秒杀]")

    def _pick_flash_sale_product(self) -> dict | None:
        if not self.headers:
            return None
        with self.client.get(
            "/api/v1/flash-sale/products",
            params={"page_size": 20},
            headers=self.headers,
            name="[秒杀] 秒杀商品列表",
            catch_response=True,
        ) as r:
            if r.status_code != 200:
                r.failure(f"list flash sale products failed: {r.status_code} {_response_detail(r)}")
                return None

            items = r.json().get("items", [])
            if not items:
                r.failure("no flash sale products available")
                return None
            return random.choice(items)

    @task
    def rush(self):
        if not self.headers:
            return

        target = self._pick_flash_sale_product()
        if not target:
            return

        product_id = target["id"]

        with self.client.post(
            f"/api/v1/flash-sale/{product_id}/lottery",
            headers=self.headers,
            name="[秒杀] 抽签",
            catch_response=True,
        ) as lottery:
            if lottery.status_code != 200:
                lottery.failure(f"lottery failed: {lottery.status_code} {_response_detail(lottery)}")
                return

        with self.client.get(
            f"/api/v1/flash-sale/{product_id}/lottery/status",
            headers=self.headers,
            name="[秒杀] 查询资格",
            catch_response=True,
        ) as status_resp:
            if status_resp.status_code != 200:
                status_resp.failure(f"lottery status failed: {status_resp.status_code} {_response_detail(status_resp)}")
                return

            status_data = status_resp.json()
            if not status_data.get("entered"):
                status_resp.failure("lottery status returned entered=false")
                return

            won = bool(status_data.get("won"))

        if not won:
            return

        # 清空购物车后加购秒杀商品
        _clear_cart(self.client, self.headers, "[秒杀]")

        with self.client.post(
            "/api/v1/cart/items",
            json={"product_id": product_id, "quantity": 1},
            headers=self.headers,
            name="[秒杀] 加购",
            catch_response=True,
        ) as cart_resp:
            if cart_resp.status_code != 201:
                cart_resp.failure(f"add cart failed: {cart_resp.status_code} {_response_detail(cart_resp)}")
                return

        with self.client.post(
            "/api/v1/orders",
            json={
                "address_snapshot": {
                    "name": "秒杀用户",
                    "phone": "13800000001",
                    "address": "北京市朝阳区秒杀大道1号",
                },
            },
            headers=self.headers,
            name="[秒杀] 下单",
            catch_response=True,
        ) as order_resp:
            if order_resp.status_code != 201:
                order_resp.failure(f"create order failed: {order_resp.status_code} {_response_detail(order_resp)}")
                _clear_cart(self.client, self.headers, "[秒杀]")
                return
            order_id = order_resp.json()["id"]

        rp = self.client.post(
            "/api/v1/payments",
            json={"order_id": order_id, "method": "mock"},
            headers=self.headers,
            name="[秒杀] 支付",
        )

        if rp.status_code == 201:
            self.client.post(
                "/api/v1/payments/mock/callback",
                json={"payment_no": rp.json()["payment_no"]},
                name="[秒杀] 回调",
            )


class FlashSaleUser(HttpUser):
    weight = 15
    wait_time = between(0.1, 0.5)
    tasks = [FlashSaleTasks]


class ChatTasks(TaskSet):
    @task
    def chat_flow(self):
        self.client.post("/api/v1/chat/sessions", json={}, name="[客服] 创建会话")
        self.client.get("/api/v1/chat/faq", name="[客服] 常见问题")


class ChatUser(HttpUser):
    weight = 10
    wait_time = between(3, 8)
    tasks = [ChatTasks]


@events.test_stop.add_listener
def on_stop(environment, **kw):
    s = environment.stats
    print(f"\n{'=' * 60}")
    print(f"  压测汇总 (用户池 {USER_POOL_SIZE})")
    print(f"{'=' * 60}")
    print(f"  总请求: {s.total.num_requests}  失败: {s.total.num_failures}")
    print( "  平均: %dms  P50: %dms" % (s.total.avg_response_time or 0, s.total.get_response_time_percentile(0.5) or 0))
    print( "  P95: %dms  P99: %dms" % (s.total.get_response_time_percentile(0.95) or 0, s.total.get_response_time_percentile(0.99) or 0))
    print(f"  RPS: {s.total.total_rps or 0:.1f}")
    print(f"{'=' * 60}")
    print("慢接口 Top 10:")
    entries = sorted(s.entries.items(), key=lambda x: x[1].avg_response_time or 0, reverse=True)[:10]
    for name, e in entries:
        print("  %-40s avg:%6dms  p95:%6dms  err:%d" % (
            name[:40], e.avg_response_time or 0,
            e.get_response_time_percentile(0.95) or 0, e.num_failures,
        ))
    print()

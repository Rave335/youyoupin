"""
Locust 高并发压测脚本 — 优有品电商平台

使用方法:
  locust -f locustfile.py --host=http://localhost:8000
  locust -f locustfile.py --headless -u 100 -r 10 --run-time 5m --html=report.html
"""

import random

from locust import HttpUser, task, between, events, TaskSet
from locust.runners import MasterRunner


# ═══════════════════════ 预注册测试用户 ═══════════════════════

TEST_USERS = [
    {"username": f"lt_{i}", "email": f"lt_{i}@t.com", "password": "test123"}
    for i in range(100)
]


@events.init.add_listener
def on_init(environment, **_kw):
    if isinstance(environment.runner, MasterRunner):
        return
    print(f"\n[Locust] 预注册 {len(TEST_USERS[:50])} 个测试用户...")
    import requests
    base = environment.host or "http://localhost:8000"
    for u in TEST_USERS[:50]:
        try:
            requests.post(f"{base}/api/v1/auth/register/email", json={
                "username": u["username"], "email": u["email"], "password": u["password"],
            }, timeout=5)
        except Exception:
            pass
    # 预登录
    environment.tokens = {}
    for u in TEST_USERS[:50]:
        try:
            r = requests.post(f"{base}/api/v1/auth/login", json={
                "email": u["email"], "password": u["password"],
            }, timeout=5)
            if r.status_code == 200:
                environment.tokens[u["email"]] = r.json()["access_token"]
        except Exception:
            pass
    print(f"[Locust] {len(environment.tokens)} 个 token 已缓存\n")


def login_user(env, client, tag=""):
    """随机选测试用户登录，返回 headers"""
    email = f"lt_{random.randint(0, 49)}@t.com"
    tokens = getattr(env, "tokens", {})
    token = tokens.get(email)
    if token:
        return {"Authorization": f"Bearer {token}"}
    r = client.post("/api/v1/auth/login", json={
        "email": email, "password": "test123",
    }, name=f"{tag}登录")
    if r.status_code == 200:
        return {"Authorization": f"Bearer {r.json()['access_token']}"}
    return {}


# ═══════════════════════ 场景1: 匿名浏览 (50%) ═══════════════════════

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


# ═══════════════════════ 场景2: 完整下单 (25%) ═══════════════════════

class OrderTasks(TaskSet):
    FLASHSALE_PRODUCT = 1  # 秒杀商品 ID，普通下单避开它

    def on_start(self):
        self.headers = login_user(self.user.environment, self.client, "[下单]")

    @task
    def checkout(self):
        if not self.headers:
            return

        # 1. 商品列表 — 避开秒杀商品
        r = self.client.get("/api/v1/products?page_size=20", name="[下单] 商品列表")
        if r.status_code != 200:
            return
        items = [p for p in r.json().get("items", []) if p["id"] != self.FLASHSALE_PRODUCT]
        if not items:
            return

        # 2. 加购 1-2 件
        for p in random.sample(items, min(2, len(items))):
            self.client.post("/api/v1/cart/items", json={
                "product_id": p["id"], "quantity": random.randint(1, 2),
            }, headers=self.headers, name="[下单] 加购")

        # 3. 下单
        r = self.client.post("/api/v1/orders", json={
            "address_snapshot": {
                "name": "压测用户",
                "phone": "13800000000",
                "address": "浙江省杭州市西湖区测试街道999号",
            },
        }, headers=self.headers, name="[下单] 创建订单")

        # 4. 下单失败 → 清空购物车，下次从头开始
        if r.status_code != 201:
            self.client.delete("/api/v1/cart", headers=self.headers, name="[下单] 清空购物车")
            return

        # 5. 支付
        order = r.json()
        rp = self.client.post("/api/v1/payments", json={
            "order_id": order["id"], "method": "mock",
        }, headers=self.headers, name="[下单] 创建支付")

        if rp.status_code == 201:
            payment_no = rp.json()["payment_no"]
            self.client.post("/api/v1/payments/mock/callback", json={
                "payment_no": payment_no,
            }, name="[下单] 模拟回调")


class OrderUser(HttpUser):
    weight = 25
    wait_time = between(2, 5)
    tasks = [OrderTasks]


# ═══════════════════════ 场景3: 秒杀 (15%) ═══════════════════════

class FlashSaleTasks(TaskSet):
    TARGET = 1  # 目标商品 ID，压测前改成实际低库存商品

    def on_start(self):
        self.headers = login_user(self.user.environment, self.client, "[秒杀]")

    @task
    def rush(self):
        if not self.headers:
            return

        # 1. 加购目标商品
        self.client.post("/api/v1/cart/items", json={
            "product_id": self.TARGET, "quantity": 1,
        }, headers=self.headers, name="[秒杀] 加购")

        # 2. 立即下单
        r = self.client.post("/api/v1/orders", json={
            "address_snapshot": {
                "name": "秒杀用户",
                "phone": "13800000001",
                "address": "北京市朝阳区秒杀大道1号",
            },
        }, headers=self.headers, name="[秒杀] 下单")

        # 3. 下单失败 → 清空购物车
        if r.status_code != 201:
            self.client.delete("/api/v1/cart", headers=self.headers, name="[秒杀] 清空购物车")
            return

        # 4. 支付
        rp = self.client.post("/api/v1/payments", json={
            "order_id": r.json()["id"], "method": "mock",
        }, headers=self.headers, name="[秒杀] 支付")

        if rp.status_code == 201:
            self.client.post("/api/v1/payments/mock/callback", json={
                "payment_no": rp.json()["payment_no"],
            }, name="[秒杀] 回调")


class FlashSaleUser(HttpUser):
    weight = 15
    wait_time = between(0.1, 0.5)
    tasks = [FlashSaleTasks]


# ═══════════════════════ 场景4: AI客服 (10%) ═══════════════════════

class ChatTasks(TaskSet):
    def on_start(self):
        self.sid = None

    @task
    def chat_flow(self):
        r = self.client.post("/api/v1/chat/sessions", json={}, name="[客服] 创建会话")
        if r.status_code == 200:
            self.sid = r.json().get("session_id")
        self.client.get("/api/v1/chat/faq", name="[客服] FAQ")


class ChatUser(HttpUser):
    weight = 10
    wait_time = between(3, 8)
    tasks = [ChatTasks]


# ═══════════════════════ 压测结束汇总 ═══════════════════════

@events.test_stop.add_listener
def on_stop(environment, **kw):
    s = environment.stats
    print(f"\n{'='*60}")
    print(f"  压测汇总")
    print(f"{'='*60}")
    print(f"  总请求: {s.total.num_requests}  失败: {s.total.num_failures}")
    print(f"  平均: {s.total.avg_response_time:.0f}ms  P50: {s.total.get_response_time_percentile(0.5):.0f}ms")
    print(f"  P95: {s.total.get_response_time_percentile(0.95):.0f}ms  P99: {s.total.get_response_time_percentile(0.99):.0f}ms")
    print(f"  RPS: {s.total.total_rps:.1f}")
    print(f"{'='*60}")
    print("慢接口 Top 10:")
    entries = sorted(s.entries.items(), key=lambda x: x[1].avg_response_time, reverse=True)[:10]
    for name, e in entries:
        print(f"  {name:36s} avg:{e.avg_response_time:6.0f}ms  p95:{e.get_response_time_percentile(0.95):6.0f}ms  err:{e.num_failures}")
    print()

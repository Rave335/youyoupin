"""知识库种子数据 - 将 FAQ/政策/产品知识写入 knowledge_doc 表。先启动 MySQL，再运行本脚本。"""
import asyncio
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy import text

DATABASE_URL = "mysql+aiomysql://root:root@localhost:3307/ecommerce"

docs = [
    # ---------- 售前 / 政策 ----------
    {"title": "配送范围与费用", "category": "policy",
     "content": "全国配送（港澳台及偏远地区除外）。订单满99元包邮，不满99元收取8元运费。默认使用中通快递，3-5个工作日送达。如需加急配送可选择顺丰特快，运费到付。"},
    {"title": "退换货政策", "category": "policy",
     "content": "支持7天无理由退换货。商品需保持原包装完整、配件齐全、不影响二次销售。退货运费由买家承担（质量问题除外）。换货双向运费由平台承担。"},
    {"title": "退款时效", "category": "policy",
     "content": "收到退货后1-3个工作日内完成质检，质检通过后立即退款。支付宝/微信支付退款原路返回，到账时间1-5个工作日。银行卡支付退款3-7个工作日到账。"},
    {"title": "支付方式", "category": "policy",
     "content": "支持支付宝、微信支付、银联银行卡支付。支付订单30分钟内未付款将自动取消。平台已通过PCI DSS支付安全认证，支付信息全程加密传输。"},
    {"title": "发票开具", "category": "policy",
     "content": "支持开具增值税电子普通发票和增值税专用发票。下单时在备注栏填写发票抬头和税号，发票将在确认收货后3个工作日内开具。电子发票发送至注册邮箱。"},
    {"title": "质量保证", "category": "policy",
     "content": "所有商品均来自品牌授权或正规渠道。手机数码类产品享受1年官方质保，电脑办公产品2年质保，服装鞋帽类商品30天内出现非人为质量问题可换货。"},

    # ---------- 账号 ----------
    {"title": "注册与登录", "category": "account",
     "content": "支持手机号注册和邮箱注册。注册需验证手机号/邮箱，设置6-20位密码。支持微信/支付宝快捷登录。连续5次密码错误账号将临时锁定30分钟。"},
    {"title": "密码找回", "category": "account",
     "content": "在登录页面点击"忘记密码"，通过注册手机号或邮箱接收验证码，验证后设置新密码。如手机号和邮箱均已停用，请联系客服人工核实身份后重置。"},
    {"title": "会员权益", "category": "account",
     "content": "会员分普通会员、银卡会员、金卡会员三个等级。消费累计升级：银卡累计消费满2000元，享9.5折；金卡满10000元，享9折。生日当月享双倍积分和专属优惠券。"},
    {"title": "积分规则", "category": "account",
     "content": "消费1元积1分，100积分可兑换1元优惠券。积分有效期为获得之日起12个月。每日签到赠送5-20随机积分，连续签到7天额外赠送50积分。积分可在结算时直接抵扣。"},

    # ---------- 售后 ----------
    {"title": "退货流程", "category": "faq",
     "content": "退货流程：1.APP/网站订单详情页点击"申请退货"；2.填写退货原因并上传凭证照片；3.客服1-2小时审核；4.审核通过后推送退货地址；5.用户寄回商品并填写物流单号；6.仓库签收质检退款。也可联系在线客服人工处理。"},
    {"title": "商品破损处理", "category": "faq",
     "content": "收到商品如有破损，请在签收时当面验货，确认为运输损坏可拒收。如已签收发现破损，24小时内拍照联系客服，凭照片核实后可全额退款或换货，无需承担退货运费。"},
    {"title": "订单取消规则", "category": "faq",
     "content": "待付款状态的订单可随时取消。已付款未发货的订单取消后全额退款。已发货订单需先拒收或退货后再退款。30分钟未付款的订单系统将自动取消。"},
    {"title": "联系人工客服", "category": "faq",
     "content": "人工客服工作时间：每天9:00-22:00。可通过以下方式联系：1.在线客服对话框输入"转人工"；2.拨打客服热线400-XXX-XXXX；3.发送邮件至support@ecommerce.com。非工作时间留言将在次日优先回复。"},

    # ---------- 产品知识 ----------
    {"title": "手机选购指南", "category": "product",
     "content": "选购手机主要看处理器（骁龙8系/天玑9000系列）、内存（建议8GB起）、存储（128GB起）、屏幕（OLED/AMOLED优先）、摄像头（主摄+超广角+长焦）、电池（4500mAh以上）和系统更新支持。旗舰机型适合游戏和摄影，中端机型满足日常使用，入门机型适合老人和备用机。"},
    {"title": "笔记本电脑选购指南", "category": "product",
     "content": "选购笔记本按用途选择：办公学习推荐轻薄本（i5/R5+16GB+512GB，续航8小时以上）；设计剪辑推荐创造本（i7/R7+32GB+独立显卡+高色域屏）；游戏推荐游戏本（i7/R7+RTX4060以上+16GB+144Hz刷新屏）。建议关注重量、接口数量和散热性能。"},
    {"title": "平板电脑对比", "category": "product",
     "content": "iPad适合创作设计和生态联动（Procreate、GoodNotes等独占应用），安卓平板性价比高（华为MatePad、小米平板），Windows平板兼顾办公（Surface系列）。屏幕尺寸10-13英寸为主流，存储建议128GB起步，WiFi版比蜂窝版便宜约1000元。"},
    {"title": "耳机选购指南", "category": "product",
     "content": "无线耳机分入耳式、半入耳式、头戴式。主动降噪（ANC）功能适合通勤和办公。蓝牙5.3以上支持LE Audio更省电。TWS真无线耳机续航4-8小时（含充电盒20-30小时）。HiFi耳机追求高保真音质，需搭配解码耳放使用。品牌推荐：索尼、Bose、苹果、华为。"},
    {"title": "男装尺码指南", "category": "product",
     "content": "男装上衣：S码胸围88-92cm/身高160-168cm，M码胸围92-96cm/身高168-175cm，L码胸围96-102cm/身高175-182cm，XL码胸围102-108cm/身高182-188cm。裤子腰围（厘米÷2.54=英寸）：72cm≈28码，76cm≈30码，80cm≈31码，84cm≈33码。选购时参考商品详情页的尺码表。"},
    {"title": "女装面料知识", "category": "product",
     "content": "常见面料：纯棉（透气吸汗、易皱缩水）、麻（凉爽透气、易皱）、真丝（柔软丝滑、需干洗）、羊毛（保暖性好、会缩水）、聚酯纤维（抗皱耐用、透气性差）、莱赛尔（丝滑环保、价格适中）。建议贴身衣物选天然面料，外套可选混纺面料兼顾版型与舒适。"},
    {"title": "商品搜索技巧", "category": "product",
     "content": "搜索技巧：1.使用具体关键词替代笼统词汇（"蓝牙降噪耳机"优于"耳机"）；2.使用筛选功能精确匹配（价格区间、品牌、规格参数）；3.对比同品类热销排行；4.关注商品评价中的实拍图和追评；5.善用收藏夹比价。搜索不到的商品可联系客服帮忙查找。"},
]

async def main():
    engine = create_async_engine(DATABASE_URL)
    async with engine.begin() as conn:
        for d in docs:
            await conn.execute(
                text("INSERT INTO knowledge_doc (title, content, category, is_active) VALUES (:title, :content, :category, 1)"),
                d,
            )
        result = await conn.execute(text("SELECT COUNT(*) FROM knowledge_doc"))
        count = result.scalar()
        print(f"Seeded {count} knowledge documents.")
    await engine.dispose()

if __name__ == "__main__":
    asyncio.run(main())

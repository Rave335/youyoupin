# 企业级电商网站 + AI 智能客服

全栈电商平台，集成 LangChain RAG 智能客服。

## 技术栈

| 层 | 技术 |
|---|---|
| 前端 | React 19 + Vite + TypeScript + Ant Design 5 + Zustand |
| 后端 | FastAPI + SQLAlchemy 2.0 async + Pydantic v2 |
| 数据库 | MySQL 8.0 + Redis 7 (Cache-Aside) |
| 消息队列 | RabbitMQ 3.13 (aio-pika) |
| AI 引擎 | LangChain + Chroma + Ollama (qwen2.5:7b + bge-m3) |
| 部署 | Docker Compose |

## 功能

- 用户认证 (JWT + bcrypt + 短信验证码)
- 商品浏览 (分类/搜索/排序/Redis 缓存)
- 购物车 + 订单 (库存扣减/超时取消延迟队列)
- 支付 (多支付渠道/回调/状态机)
- **AI 智能客服** (RAG 混合检索 + 意图分类 + WebSocket 流式)
- 管理后台 (商品/分类/订单/知识库 CRUD)

## 快速启动

```bash
# 1. 启动基础设施
docker compose up -d mysql redis rabbitmq chroma ollama

# 2. 拉取 AI 模型
docker exec -it $(docker ps -qf name=ollama) ollama pull qwen2.5:7b
docker exec -it $(docker ps -qf name=ollama) ollama pull bge-m3

# 3. 初始化数据库
cd backend && alembic upgrade head && cd ..

# 4. 种子数据 + 索引知识库
python scripts/seed_knowledge.py
python scripts/seed_data.py
python scripts/index_knowledge.py

# 5. 启动全部服务
docker compose up -d

# 6. 访问
# 前端: http://localhost
# API 文档: http://localhost:8000/docs
# RabbitMQ: http://localhost:15672
```

## 本地开发

```bash
# 后端
cd backend
uv sync
uvicorn app.main:app --reload --port 8000

# 前端
cd frontend
npm install
npm run dev
```

## API 概览

```
/api/v1/auth     # 认证 (注册/登录/令牌刷新)
/api/v1/products  # 商品 (列表/详情/搜索/热销)
/api/v1/categories # 分类
/api/v1/cart      # 购物车
/api/v1/orders    # 订单
/api/v1/payments  # 支付
/api/v1/chat      # AI 客服 (SSE)
/ws/chat/{id}     # AI 客服 (WebSocket)
/api/v1/admin     # 管理后台
```

## 项目结构

```
├── frontend/          # React SPA
│   └── src/
│       ├── pages/     # 14 页面组件
│       ├── components/ # ChatWidget, Layout, ProductCard
│       ├── stores/    # Zustand (auth, cart, chat)
│       └── api/       # Axios 封装
├── backend/
│   └── app/
│       ├── api/v1/    # 路由层 (11 模块)
│       ├── services/  # 业务逻辑层
│       ├── models/    # ORM 模型 (12 张表)
│       ├── ai_engine/ # LangChain RAG 引擎
│       ├── cache/     # Redis Cache-Aside
│       ├── mq/        # RabbitMQ 生产者/消费者
│       └── middleware/ # CORS/限流/安全头
├── scripts/           # 种子数据 + 知识库索引
├── tests/             # pytest 测试
└── docker-compose.yml
```

## 测试

```bash
pip install ".[dev]"
pytest tests/ -v
```

# 星载 AI/专用计算卫星信息采集与可视化系统

持续采集已入轨且有公开证据支持 AI/ML 任务、AI 加速硬件或专用星上智能计算载荷的卫星信息，并提供实时 3D/2D 可视化界面。`special` 是兼容字段，不表示泛化的军用或其他特殊任务卫星。

## 系统架构

```
前端 (React + Cesium) → 后端 (FastAPI) → 数据库 (PostgreSQL + TimescaleDB)
                                ↑
                        LLM Agent 采集层 (Gemini + 浏览器 + API)
```

## 快速开始

### 前置条件

- Docker & Docker Compose
- Node.js 20+ (本地开发)
- Python 3.12+ (本地开发)

### 配置

1. 复制环境变量文件：
   ```bash
   cp .env.example .env
   ```

2. 编辑 `.env`，填入必要的 API Key：
   - `AIHUBMIX_API_KEY`: 必需，用于 Gemini 搜索采集
   - `N2YO_API_KEY`: 可选，用于实时卫星位置
   - `SPACETRACK_USER/PASSWORD`: 可选，用于官方 TLE 数据

### 启动服务

```bash
# 使用 Docker Compose 启动所有服务
docker compose up -d

# 查看日志
docker compose logs -f

# 停止服务
docker compose down
```

服务地址：
- 前端: http://localhost:3000
- 后端 API: http://localhost:8000
- API 文档: http://localhost:8000/docs

### 本地开发

#### 后端
```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

#### 前端
```bash
cd frontend
npm install
npm run dev
```

## 数据来源

系统从以下可信来源获取数据：

| 来源 | 类型 | 数据内容 |
|------|------|----------|
| CelesTrak | API | TLE 轨道数据 |
| Space-Track.org | API | 官方 TLE 数据 |
| N2YO | API | 实时位置 |
| SatNOGS | API | 卫星元数据 |
| Spaceflight News API | API | 航天新闻 |
| Gemini + Google Search | AI 搜索 | 星载 AI/专用计算卫星动态 |

详细信息见 `/sources` 页面。

## 项目结构

```
satellite-tracker/
├── backend/           # FastAPI 后端
│   ├── app/          # 应用代码
│   ├── agents/       # LLM Agent 采集
│   ├── scheduler/    # 定时任务
│   └── migrations/   # 数据库迁移
├── frontend/         # React 前端
│   └── src/
│       ├── components/  # UI 组件
│       ├── hooks/       # React Hooks
│       ├── services/    # API/WebSocket
│       └── stores/      # Zustand 状态
├── config/           # 配置文件
└── docker-compose.yml
```

## 技术栈

- **前端**: React 18, TypeScript, Cesium.js, Ant Design, Zustand
- **后端**: FastAPI, SQLAlchemy, asyncpg, Skyfield
- **数据库**: PostgreSQL + TimescaleDB
- **采集**: OpenAI SDK (Gemini), Playwright, aiohttp
- **调度**: APScheduler

## License

MIT

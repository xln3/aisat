"""WebSocket 实时推送服务"""
import asyncio
import json
from datetime import datetime
from typing import Set
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db, AsyncSessionLocal
from ..models import Satellite
from ..services.orbit_calculator import orbit_calculator

router = APIRouter()


class ConnectionManager:
    """WebSocket 连接管理器"""

    def __init__(self):
        self.active_connections: Set[WebSocket] = set()
        self._broadcast_task = None

    async def connect(self, websocket: WebSocket):
        """接受新连接"""
        await websocket.accept()
        self.active_connections.add(websocket)
        print(f"WebSocket connected. Total connections: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket):
        """移除连接"""
        self.active_connections.discard(websocket)
        print(f"WebSocket disconnected. Total connections: {len(self.active_connections)}")

    async def broadcast(self, message: dict):
        """广播消息到所有客户端"""
        if not self.active_connections:
            return

        data = json.dumps(message, default=str)
        dead_connections = set()

        for connection in self.active_connections.copy():
            try:
                await connection.send_text(data)
            except Exception:
                dead_connections.add(connection)

        # 清理死连接
        self.active_connections -= dead_connections

    async def start_position_broadcast(self, interval: float = 1.0):
        """启动位置广播任务"""
        if self._broadcast_task is not None:
            return

        self._broadcast_task = asyncio.create_task(
            self._position_broadcast_loop(interval)
        )

    async def stop_position_broadcast(self):
        """停止位置广播任务"""
        if self._broadcast_task:
            self._broadcast_task.cancel()
            self._broadcast_task = None

    async def _position_broadcast_loop(self, interval: float):
        """位置广播循环"""
        while True:
            try:
                if self.active_connections:
                    # 获取数据库会话
                    async with AsyncSessionLocal() as db:
                        # 查询活跃卫星（限制数量以保证性能）
                        query = select(Satellite).where(
                            Satellite.tle_line1.isnot(None),
                            Satellite.tle_line2.isnot(None),
                            Satellite.status == 'active',
                        ).limit(500)

                        result = await db.execute(query)
                        satellites = result.scalars().all()

                        # 准备计算数据
                        sat_data = [
                            {
                                "norad_id": s.norad_id,
                                "name": s.name,
                                "tle_line1": s.tle_line1,
                                "tle_line2": s.tle_line2,
                            }
                            for s in satellites
                        ]

                        # 批量计算位置
                        now = datetime.utcnow()
                        positions = orbit_calculator.batch_positions(sat_data, now)

                        # 广播
                        await self.broadcast({
                            "type": "position_update",
                            "timestamp": now.isoformat(),
                            "positions": positions,
                        })

            except asyncio.CancelledError:
                break
            except Exception as e:
                print(f"Position broadcast error: {e}")

            await asyncio.sleep(interval)


# 全局连接管理器
manager = ConnectionManager()


@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    """WebSocket 端点"""
    await manager.connect(websocket)

    # 确保广播任务已启动
    await manager.start_position_broadcast()

    try:
        while True:
            # 保持连接，接收客户端消息（如果有）
            data = await websocket.receive_text()

            # 处理客户端请求
            try:
                message = json.loads(data)
                msg_type = message.get("type")

                if msg_type == "ping":
                    await websocket.send_text(json.dumps({"type": "pong"}))

            except json.JSONDecodeError:
                pass

    except WebSocketDisconnect:
        manager.disconnect(websocket)

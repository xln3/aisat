/**
 * WebSocket 服务
 */
import ReconnectingWebSocket from 'reconnecting-websocket';
import type { WebSocketMessage, SatellitePosition } from '../types/satellite';

type MessageHandler = (message: WebSocketMessage) => void;

class WebSocketService {
  private ws: ReconnectingWebSocket | null = null;
  private handlers: Set<MessageHandler> = new Set();
  private url: string;

  constructor() {
    this.url = import.meta.env.VITE_WS_URL || `ws://${window.location.host}/ws`;
  }

  connect(): void {
    if (this.ws) {
      return;
    }

    this.ws = new ReconnectingWebSocket(this.url, [], {
      maxRetries: 10,
      connectionTimeout: 5000,
      maxReconnectionDelay: 10000,
    });

    this.ws.onopen = () => {
      console.log('WebSocket connected');
    };

    this.ws.onclose = () => {
      console.log('WebSocket disconnected');
    };

    this.ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    this.ws.onmessage = (event) => {
      try {
        const message: WebSocketMessage = JSON.parse(event.data);
        this.handlers.forEach((handler) => handler(message));
      } catch (e) {
        console.error('Failed to parse WebSocket message:', e);
      }
    };
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  subscribe(handler: MessageHandler): () => void {
    this.handlers.add(handler);

    // 自动连接
    if (!this.ws) {
      this.connect();
    }

    // 返回取消订阅函数
    return () => {
      this.handlers.delete(handler);

      // 如果没有订阅者，断开连接
      if (this.handlers.size === 0) {
        this.disconnect();
      }
    };
  }

  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }
}

// 单例
export const websocketService = new WebSocketService();

// React Hook
import { useEffect, useState, useCallback } from 'react';

export function useWebSocket() {
  const [connected, setConnected] = useState(false);
  const [positions, setPositions] = useState<Map<number, SatellitePosition>>(new Map());

  useEffect(() => {
    const unsubscribe = websocketService.subscribe((message) => {
      if (message.type === 'position_update') {
        setPositions((prev) => {
          const newMap = new Map(prev);
          message.positions.forEach((pos) => {
            newMap.set(pos.norad_id, pos);
          });
          return newMap;
        });
      }
    });

    // 检查连接状态
    const checkConnection = () => {
      setConnected(websocketService.isConnected());
    };

    const interval = setInterval(checkConnection, 1000);
    checkConnection();

    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, []);

  const getPosition = useCallback(
    (noradId: number): SatellitePosition | undefined => {
      return positions.get(noradId);
    },
    [positions]
  );

  return {
    connected,
    positions,
    getPosition,
  };
}

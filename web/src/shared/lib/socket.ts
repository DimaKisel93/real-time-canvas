import { io, type Socket } from 'socket.io-client';
import type { CanvasElement } from '../../entities/canvasElement/model';

const WS_URL = import.meta.env.VITE_WS_BASE_URL || 'http://localhost:3000';

type Listener<E> = {
  [K in keyof E]: (payload: E[K]) => void;
};

/**
 * Canvas WebSocket events (matches NestJS CanvasGateway @SubscribeMessage).
 */
export interface CanvasEventsMap {
  'board:joined': {
    ok: true;
    boardId: string;
    role: string;
    elements: Array<{
      id: string;
      boardId: string;
      type: string;
      x: number;
      y: number;
      width: number | null;
      height: number | null;
      rotation: number | null;
      zIndex: number | null;
      color: string | null;
      text: string | null;
      data: Record<string, unknown> | null;
      createdById: string;
      version: number;
      createdAt: string;
      updatedAt: string;
      deletedAt: string | null;
    }>;
    user: { id: string; email: string; displayName: string };
    online: Array<{ id: string; email: string; displayName: string }>;
  };
  'board:left': { ok: true; boardId: string };

  'presence:joined': { boardId: string; user: { id: string; email: string; displayName: string } };
  'presence:left': { boardId: string; user: { id: string; email: string; displayName: string } };
  'presence:list': { boardId: string; online: Array<{ id: string; email: string; displayName: string }> };

  'cursor:move': {
    boardId: string;
    userId: string;
    user: { id: string; email: string; displayName: string };
    x: number;
    y: number;
  };

  'selection:change': {
    boardId: string;
    userId: string;
    user: { id: string; email: string; displayName: string };
    elements: string[];
  };

  'element:created': { boardId: string; element: CanvasElement; userId: string };
  'element:updated': { boardId: string; element: CanvasElement; userId: string };
  'element:deleted': {
    boardId: string;
    id: string;
    deleted: boolean;
    version: number;
    deletedArrowIds?: string[];
    causeElementId?: string;
    userId: string;
  };
  'element:conflict': {
    boardId: string;
    elementId: string;
    message: string;
    code?: string;
  };
}

export interface EmitMap {
  'board:join': { boardId: string };
  'board:leave': { boardId: string };
  'cursor:move': {
    boardId: string;
    x: number;
    y: number;
    displayName: string;
    email: string;
    userId: string;
  };
  'selection:add': { boardId: string; elementIds: string[] };
  'selection:remove': { boardId: string; elementIds: string[] };
  'selection:clear': { boardId: string };
  'typing:start': { boardId: string; elementId?: string; userId: string; displayName: string };
  'typing:stop': { boardId: string; elementId?: string; userId: string; displayName: string };
  'element:create': {
    boardId: string;
    type: string;
    x: number;
    y: number;
    width?: number;
    height?: number;
    rotation?: number;
    zIndex?: number;
    color?: string;
    text?: string;
    data?: Record<string, unknown>;
  };
  'element:update': {
    boardId: string;
    elementId: string;
    version: number;
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    rotation?: number;
    zIndex?: number;
    color?: string;
    text?: string;
    data?: Record<string, unknown>;
  };
  'element:delete': { boardId: string; elementId: string };
}

export class CanvasSocket {
  private socket: Socket | null = null;
  private listeners: Map<string, Set<(payload: unknown) => void>> = new Map();

  connect(token: string) {
    if (this.socket?.connected) return;
    this.socket = io(`${WS_URL}/canvas`, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    this.socket.on('connect', () => {
      console.log('[socket] connected');
    });
    this.socket.on('disconnect', () => {
      console.log('[socket] disconnected');
    });
    this.socket.on('connect_error', (err) => {
      console.error('[socket] connect error:', err.message);
    });
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.listeners.clear();
  }

  get connected(): boolean {
    return this.socket?.connected ?? false;
  }

  on<K extends keyof CanvasEventsMap>(event: K, handler: Listener<CanvasEventsMap>[K]) {
    const handlers = this.listeners.get(event) ?? new Set();
    handlers.add(handler as (payload: unknown) => void);
    this.listeners.set(event, handlers);
    this.socket?.on(event as string, (payload: unknown) => {
      for (const h of [...handlers]) h(payload);
    });
  }

  off<K extends keyof CanvasEventsMap>(event: K, handler?: Listener<CanvasEventsMap>[K]) {
    const handlers = this.listeners.get(event);
    if (!handlers) return;
    if (handler) {
      handlers.delete(handler as (payload: unknown) => void);
      this.socket?.off(event as string, handler as ((...args: unknown[]) => void));
    } else {
      handlers.clear();
      this.socket?.off(event as string);
    }
    this.listeners.set(event, handlers);
  }

  emit<K extends keyof EmitMap>(event: K, data: EmitMap[K]) {
    this.socket?.emit(event as string, data);
  }
}

export const canvasSocket = new CanvasSocket();
import { useEffect, useState, useCallback } from 'react';
import { canvasSocket } from '../../../shared/lib/socket';
import type {
  CanvasElement,
  RemoteCursor,
  RemoteSelection,
  PresenceUser,
  AuthUserPublic,
} from '../../../entities/canvasElement/model';
import type { CanvasEventsMap, EmitMap } from '../../../shared/lib/socket';

export function useCanvas(boardId: string | null, user: AuthUserPublic | null) {
  const [elements, setElements] = useState<CanvasElement[]>([]);
  const [cursors, setCursors] = useState<RemoteCursor[]>([]);
  const [selections, setSelections] = useState<RemoteSelection[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<PresenceUser[]>([]);
  const [joined, setJoined] = useState(false);

  useEffect(() => {
    if (!boardId || !user) return;
    const token = localStorage.getItem('auth_token');
    if (!token) return;
    canvasSocket.connect(token);
    canvasSocket.emit('board:join', { boardId });

    const onJoined = (payload: CanvasEventsMap['board:joined']) => {
      setElements(payload.elements);
      setOnlineUsers(payload.online);
      setJoined(true);
    };
    const onLeft = () => { setJoined(false); };
    const onPresenceJoined = (payload: CanvasEventsMap['presence:joined']) => {
      setOnlineUsers((prev) => [...prev, payload.user]);
    };
    const onPresenceLeft = (payload: CanvasEventsMap['presence:left']) => {
      setOnlineUsers((prev) => prev.filter((u) => u.id !== payload.user.id));
    };
    const onPresenceList = (payload: CanvasEventsMap['presence:list']) => {
      setOnlineUsers(payload.online);
    };
    const onCursorMove = (payload: CanvasEventsMap['cursor:move']) => {
      if (payload.userId === user.id) return;
      setCursors((prev) => {
        const idx = prev.findIndex((c) => c.userId === payload.userId);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { userId: payload.userId, user: payload.user, x: payload.x, y: payload.y };
          return next;
        }
        return [...prev, { userId: payload.userId, user: payload.user, x: payload.x, y: payload.y }];
      });
    };
    const onSelectionChange = (payload: CanvasEventsMap['selection:change']) => {
      setSelections((prev) => {
        const idx = prev.findIndex((s) => s.userId === payload.userId);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { userId: payload.userId, user: payload.user, elements: payload.elements };
          return next;
        }
        return [...prev, { userId: payload.userId, user: payload.user, elements: payload.elements }];
      });
    };

    const onElementCreated = (payload: CanvasEventsMap['element:created']) => {
      setElements((prev) => [...prev, payload.element].sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)));
    };
    const onElementUpdated = (payload: CanvasEventsMap['element:updated']) => {
      setElements((prev) => prev.map((e) => (e.id === payload.element.id ? payload.element : e)));
    };
    const onElementDeleted = (payload: CanvasEventsMap['element:deleted']) => {
      if (payload.deleted) {
        setElements((prev) => prev.filter((e) => e.id !== payload.id));
      }
    };

    canvasSocket.on('board:joined', onJoined);
    canvasSocket.on('board:left', onLeft);
    canvasSocket.on('presence:joined', onPresenceJoined);
    canvasSocket.on('presence:left', onPresenceLeft);
    canvasSocket.on('presence:list', onPresenceList);
    canvasSocket.on('cursor:move', onCursorMove);
    canvasSocket.on('selection:change', onSelectionChange);
    canvasSocket.on('element:created', onElementCreated);
    canvasSocket.on('element:updated', onElementUpdated);
    canvasSocket.on('element:deleted', onElementDeleted);

    return () => {
      canvasSocket.off('board:joined', onJoined);
      canvasSocket.off('board:left', onLeft);
      canvasSocket.off('presence:joined', onPresenceJoined);
      canvasSocket.off('presence:left', onPresenceLeft);
      canvasSocket.off('presence:list', onPresenceList);
      canvasSocket.off('cursor:move', onCursorMove);
      canvasSocket.off('selection:change', onSelectionChange);
      canvasSocket.off('element:created', onElementCreated);
      canvasSocket.off('element:updated', onElementUpdated);
      canvasSocket.off('element:deleted', onElementDeleted);
      canvasSocket.emit('board:leave', { boardId });
      setJoined(false);
    };
  }, [boardId, user]);

  const sendCursorMove = useCallback(
    (x: number, y: number) => {
      if (!boardId || !user) return;
      canvasSocket.emit('cursor:move', {
        boardId,
        x,
        y,
        displayName: user.displayName,
        email: user.email,
        userId: user.id,
      });
    },
    [boardId, user],
  );

  const createElement = useCallback(
    (data: Omit<EmitMap['element:create'], 'boardId'>) => {
      if (!boardId) return;
      canvasSocket.emit('element:create', { boardId, ...data });
    },
    [boardId],
  );

  const updateElement = useCallback(
    (data: Omit<EmitMap['element:update'], 'boardId'>) => {
      if (!boardId) return;
      canvasSocket.emit('element:update', { boardId, ...data });
    },
    [boardId],
  );

  const deleteElement = useCallback(
    (elementId: string) => {
      if (!boardId) return;
      canvasSocket.emit('element:delete', { boardId, elementId });
    },
    [boardId],
  );

  const addSelection = useCallback(
    (elementIds: string[]) => {
      if (!boardId) return;
      canvasSocket.emit('selection:add', { boardId, elementIds });
    },
    [boardId],
  );

  const removeSelection = useCallback(
    (elementIds: string[]) => {
      if (!boardId) return;
      canvasSocket.emit('selection:remove', { boardId, elementIds });
    },
    [boardId],
  );

  const clearSelection = useCallback(() => {
    if (!boardId) return;
    canvasSocket.emit('selection:clear', { boardId });
  }, [boardId]);

  return {
    elements,
    cursors,
    selections,
    onlineUsers,
    joined,
    sendCursorMove,
    createElement,
    updateElement,
    deleteElement,
    addSelection,
    removeSelection,
    clearSelection,
  };
}

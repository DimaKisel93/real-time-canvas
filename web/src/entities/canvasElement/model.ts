export interface CanvasElement {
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
}

export interface RemoteCursor {
  userId: string;
  user: { id: string; email: string; displayName: string };
  x: number;
  y: number;
}

export interface RemoteSelection {
  userId: string;
  user: { id: string; email: string; displayName: string };
  elements: string[];
}

export interface PresenceUser {
  id: string;
  email: string;
  displayName: string;
}

export interface AuthUserPublic {
  id: string;
  email: string;
  displayName: string;
}
import { useState } from 'react';
import { BoardHeader } from '../features/canvas/ui';
import {
  ElementsList,
  OnlineUsers,
  CursorsList,
  SelectionsList,
  CanvasActions,
} from '../features/canvas/ui';
import { useCanvas } from '../features/canvas/lib/useCanvas';
import type { AuthUser } from '../entities/user/user';

interface EditorPageProps {
  boardId: string;
  user: AuthUser;
  onLogout: () => void;
  onBack: () => void;
}

export function EditorPage({ boardId, user, onLogout, onBack }: EditorPageProps) {
  const { elements, cursors, selections, onlineUsers, joined, createElement, clearSelection } = useCanvas(boardId, user);
  const [newElement, setNewElement] = useState({ type: 'text', x: 100, y: 100 });

  return (
    <div className="max-w-4xl mx-auto p-6">
      <BoardHeader user={user} onLogout={onLogout} />
      <button onClick={onBack} className="btn-outline mb-4">← Back to boards</button>

      {!joined && !onlineUsers.length && (
        <div className="space-y-4 mb-4">
          <h2 className="text-xl">Connecting to board…</h2>
        </div>
      )}

      <ElementsList elements={elements} />
      <h2 className="text-xl mb-2">Online users</h2>
      <OnlineUsers onlineUsers={onlineUsers} />
      <h2 className="text-xl mb-2">Cursors</h2>
      <CursorsList cursors={cursors} />
      <h2 className="text-xl mb-2">Selections</h2>
      <SelectionsList selections={selections} />
      <CanvasActions
        boardId={boardId}
        createElement={createElement}
        clearSelection={clearSelection}
        newElement={newElement}
        setNewElement={setNewElement}
      />
    </div>
  );
}

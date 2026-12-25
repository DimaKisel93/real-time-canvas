import { useState, useEffect } from 'react';
import { useAuth } from './features/auth/lib/useAuth';
import { useCanvas } from './features/canvas/lib/useCanvas';
import { useBoards } from './features/boards/lib';
import { NEW_BOARD_TITLE, DEFAULT_VISIBILITY } from './features/boards/constants';
import { LoginForm, RegisterForm } from './features/auth/ui';
import { BoardsList } from './features/boards/ui';
import {
  BoardHeader,
  ElementsList,
  OnlineUsers,
  CursorsList,
  SelectionsList,
  CanvasActions,
} from './features/canvas/ui';

export default function App() {
  const { user, loading: authLoading, logout } = useAuth();
  const { boards, fetchBoards, createBoard, joinBoard } = useBoards();
  const [boardId, setBoardId] = useState<string | null>(null);
  const [newElement, setNewElement] = useState({ type: 'text', x: 100, y: 100 });

  useEffect(() => {
    if (!user) return;
    fetchBoards();
  }, [user, fetchBoards]);

  const { elements, cursors, selections, onlineUsers, joined, createElement, clearSelection } = useCanvas(boardId, user);

  const handleCreateBoard = async () => {
    try {
      await createBoard({ title: NEW_BOARD_TITLE, visibility: DEFAULT_VISIBILITY });
    } catch (err) {
      console.error('Failed to create board:', err);
    }
  };

  const handleJoinBoard = async (id: string) => {
    try {
      const joinedId = await joinBoard({ inviteCode: id });
      setBoardId(joinedId);
    } catch (err) {
      console.error('Failed to join board:', err);
    }
  };

  const handleCloseBoard = () => {
    setBoardId(null);
  };

  if (user) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <BoardHeader user={user} onLogout={logout} />

        {!joined && !onlineUsers.length && (
          <div className="space-y-4">
            <h2 className="text-xl mb-2">Join a board</h2>
            <button
              onClick={handleCloseBoard}
              className="btn-outline"
            >
              Close
            </button>
          </div>
        )}

        <section id="boards" className="mb-8">
          <h2 className="text-xl mb-4">Your boards</h2>
          {authLoading && <p>Logging in…</p>}
          {boards.length > 0 ? (
            <BoardsList
              boards={boards}
              onCreate={handleCreateBoard}
              onJoin={handleJoinBoard}
              activeBoardId={boardId}
              onClose={handleCloseBoard}
            />
          ) : (
            <ul>
              <li>Create a new board</li>
            </ul>
          )}
        </section>

        {boardId && (
          <div className="bg-gray-50 rounded p-4 mb-6">
            <h2 className="text-lg mb-2">Join board <span className="font-mono">{boardId}</span></h2>
            <button onClick={handleCloseBoard} className="btn-outline">Close</button>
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
  } else {
    return (
      <div className="max-w-sm mx-auto p-6 text-center">
        <h1 className="text-2xl font-bold mb-6">Welcome to RealTimeCanvas</h1>

        <RegisterForm />

        <LoginForm />

      </div>
    );
  }
}

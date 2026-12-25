import { useState, useEffect } from 'react';
import { useAuth } from './features/auth/lib/useAuth';
import { useBoards } from './features/boards/lib';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { EditorPage } from './pages/EditorPage';
import { AUTH_VIEWS, AUTH_VIEW_LABELS } from './features/auth/constants';
import type { AuthView } from './features/auth/constants';
import { NEW_BOARD_TITLE, DEFAULT_VISIBILITY } from './features/boards/constants';

export default function App() {
  const { user, loading: authLoading, logout } = useAuth();
  const { boards, fetchBoards, createBoard, joinBoard } = useBoards();
  const [boardId, setBoardId] = useState<string | null>(null);
  const [authView, setAuthView] = useState<AuthView>(AUTH_VIEWS['LOGIN']);

  useEffect(() => {
    if (!user) return;
    fetchBoards();
  }, [user, fetchBoards]);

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

  const handleLogout = () => {
    setBoardId(null);
    logout();
  };

  if (authLoading) {
    return <div className="text-center">Logging in…</div>;
  }

  if (!user) {
    return (
      <div className="max-w-sm mx-auto p-6 text-center">
        <h1 className="text-2xl font-bold mb-6">Welcome to RealTimeCanvas</h1>
        {authView === AUTH_VIEWS['LOGIN'] ? <LoginPage /> : <RegisterPage />}
        <button
          onClick={() => setAuthView(authView === AUTH_VIEWS['LOGIN'] ? AUTH_VIEWS['REGISTER'] : AUTH_VIEWS['LOGIN'])}
          className="btn-outline mt-4"
        >
          {AUTH_VIEW_LABELS[authView]}
        </button>
      </div>
    );
  }

  if (boardId) {
    return (
      <EditorPage
        boardId={boardId}
        user={user}
        onLogout={handleLogout}
        onBack={handleCloseBoard}
      />
    );
  }

  return (
    <DashboardPage
      user={user}
      boards={boards}
      onLogout={handleLogout}
      onCreate={handleCreateBoard}
      onJoin={handleJoinBoard}
      activeBoardId={boardId}
      onClose={handleCloseBoard}
    />
  );
}

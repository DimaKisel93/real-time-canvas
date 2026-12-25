import { BoardHeader } from '../features/canvas/ui';
import { BoardsList } from '../features/boards/ui';
import type { AuthUser } from '../entities/user/user';
import type { Board } from '../shared/lib/api';

interface DashboardPageProps {
  user: AuthUser | null;
  boards: Board[];
  onLogout: () => void;
  onCreate: () => void;
  onJoin: (boardId: string) => void;
  onClose: (boardId: string) => void;
  activeBoardId: string | null;
}

export function DashboardPage({
  user,
  boards,
  onLogout,
  onCreate,
  onJoin,
  onClose,
  activeBoardId,
}: DashboardPageProps) {
  return (
    <div className="max-w-4xl mx-auto p-6">
      <BoardHeader user={user} onLogout={onLogout} />

      <section id="boards" className="mt-8">
        <h2 className="text-xl mb-4">Your boards</h2>
        {boards.length > 0 ? (
          <BoardsList
            boards={boards}
            onCreate={onCreate}
            onJoin={onJoin}
            activeBoardId={activeBoardId}
            onClose={onClose}
          />
        ) : (
          <p>No boards yet. Create a new one!</p>
        )}
      </section>
    </div>
  );
}

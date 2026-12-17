import type { AuthUser } from '../../../entities/user/user';

interface BoardHeaderProps {
  user: AuthUser | null;
  onLogout: () => void;
}

export function BoardHeader({ user, onLogout }: BoardHeaderProps) {
  return (
    <div className="flex justify-between items-center mb-4">
      <h1 className="text-3xl font-bold">RealTimeCanvas</h1>
      {user && (
        <button onClick={onLogout} className="btn-outline">
          Выйти
        </button>
      )}
    </div>
  );
}
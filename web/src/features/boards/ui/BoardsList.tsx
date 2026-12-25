import type { Board } from '../../../shared/lib/api';
import { VISIBILITY_LABELS } from '../constants';

interface BoardsListProps {
  boards: Board[];
  onCreate: () => void;
  onJoin: (boardId: string) => void;
  activeBoardId: string | null;
  onClose: (boardId: string) => void;
}

export function BoardsList({ boards, onCreate, onJoin, activeBoardId, onClose }: BoardsListProps) {
  return (
    <div className="space-y-4">
      <div>
        <button onClick={onCreate} className="btn-outline">
          + Create new board
        </button>
      </div>

      <ul className="grid grid-cols-2 gap-4">
        {boards.map((board) => (
          <li
            key={board.id}
            className={`border rounded p-4 cursor-pointer transition-colors ${
              activeBoardId === board.id
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-200 hover:border-blue-300'
            }`}
            onClick={() => onJoin(board.id)}
          >
            <h3 className="font-medium mb-1">{board.title}</h3>
            <p className="text-sm text-gray-500">
              {VISIBILITY_LABELS[board.visibility as keyof typeof VISIBILITY_LABELS] ?? VISIBILITY_LABELS.PRIVATE}
            </p>
            {activeBoardId === board.id && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onClose(board.id);
                }}
                className="btn-outline mt-2"
              >
                Close
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
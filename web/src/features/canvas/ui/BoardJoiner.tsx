interface BoardJoinerProps {
  boardId: string | null;
  setBoardId: (id: string | null) => void;
  joined: boolean;
  onlineUsersLength: number;
}

export function BoardJoiner({ boardId, setBoardId, joined, onlineUsersLength }: BoardJoinerProps) {
  if (!joined && onlineUsersLength === 0) {
    return (
      <div className="space-y-4">
        <h2 className="text-xl mb-2">Join a board</h2>
        <button onClick={() => setBoardId(null)} className="btn-outline">
          Close
        </button>
      </div>
    );
  }

  return (
    <div className="border border-gray-200 rounded p-4 mb-4">
      <h3 className="font-medium">
        Board <span className="font-mono">{boardId ?? '—'}</span>
      </h3>
      <button onClick={() => setBoardId(null)} className="btn-outline">
        Close
      </button>
    </div>
  );
}
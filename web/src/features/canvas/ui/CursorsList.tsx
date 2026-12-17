import type { RemoteCursor } from '../../../entities/canvasElement/model';

interface CursorsListProps {
  cursors: RemoteCursor[];
}

export function CursorsList({ cursors }: CursorsListProps) {
  return (
    <ul className="list-disc ml-5 space-y-1">
      {cursors.map((c) => (
        <li key={c.userId}>
          {c.user.displayName} @ ({c.x}, {c.y})
        </li>
      ))}
    </ul>
  );
}
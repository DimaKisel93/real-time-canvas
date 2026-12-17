import type { RemoteSelection } from '../../../entities/canvasElement/model';

interface SelectionsListProps {
  selections: RemoteSelection[];
}

export function SelectionsList({ selections }: SelectionsListProps) {
  return (
    <ul className="list-disc ml-5 space-y-1">
      {selections.map((s) => (
        <li key={s.userId}>
          User {s.user.displayName} selected {s.elements.join(',')}
        </li>
      ))}
    </ul>
  );
}
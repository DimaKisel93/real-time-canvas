interface NewElement {
  type: string;
  x: number;
  y: number;
}

interface CanvasActionsProps {
  boardId: string | null;
  createElement: (data: NewElement) => void;
  clearSelection: () => void;
  newElement: NewElement;
  setNewElement: (next: NewElement) => void;
}

export function CanvasActions({
  boardId,
  createElement,
  clearSelection,
  newElement,
  setNewElement,
}: CanvasActionsProps) {
  if (!boardId) return null;

  return (
    <div className="mt-6 space-y-4">
      <h2 className="text-xl mb-2">Actions</h2>
      <button onClick={clearSelection} className="btn-primary">
        Clear selection
      </button>
      <input
        type="text"
        value={newElement.type}
        onChange={(e) => setNewElement({ ...newElement, type: e.target.value })}
        placeholder="type"
      />
      <input
        type="number"
        value={newElement.x}
        onChange={(e) => setNewElement({ ...newElement, x: +e.target.value })}
      />
      <input
        type="number"
        value={newElement.y}
        onChange={(e) => setNewElement({ ...newElement, y: +e.target.value })}
      />
      <button onClick={() => createElement(newElement)} className="btn-primary">
        Create element
      </button>
    </div>
  );
}
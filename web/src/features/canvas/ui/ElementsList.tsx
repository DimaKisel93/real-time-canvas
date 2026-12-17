import type { CanvasElement } from '../../../entities/canvasElement/model';

interface ElementsListProps {
  elements: CanvasElement[];
}

export function ElementsList({ elements }: ElementsListProps) {
  return (
    <div className="mt-6 space-y-4">
      <h2 className="text-xl mb-2">Elements</h2>
      <div className="grid grid-cols-2 gap-2">
        {elements.map((el) => (
          <div key={el.id} className="rounded border p-2">
            <p>{el.type || el.text || ''}</p>
            <p>Pos: ({el.x}, {el.y})</p>
          </div>
        ))}
      </div>
    </div>
  );
}
import { vi } from 'vitest';

import { BoardsService } from '../boards/boards.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ElementsService } from './elements.service.js';

export const boardId = 'board-1';
export const userId = 'user-1';

// Тип строки, которую findMany возвращает (id + data)
export type LinkedArrowRow = {
  id: string;
  data: Record<string, unknown>;
};

/** Создаёт стрелку с заданными полями */
export function makeArrowData(overrides: Record<string, unknown> = {}) {
  return {
    id: 'arrow-1',
    boardId,
    type: 'ARROW',
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    version: 1,
    data: {
      x1: 0,
      y1: 0,
      x2: 100,
      y2: 100,
      lineStyle: 'solid',
      ...overrides,
    },
  };
}

export function setupElementsService(): any {
  const findFirst = vi.fn();

  // Хранилище связных стрелок — массив объектов { id, data }
  let linkedArrowRows: LinkedArrowRow[] = [];

  // findMany имитирует фильтрацию Prisma по JSON-полю `data` через where.OR
  const findMany = vi.fn(async ({ where }: { where: unknown }) => {
    if (!Array.isArray((where as { OR?: unknown[] })?.OR)) {
      return linkedArrowRows;
    }
    const or = (where as { OR: unknown[] }).OR;
    return linkedArrowRows.filter((row: LinkedArrowRow) =>
      or.some(
        (cond) =>
          (cond as { data: { path: string[]; equals: unknown } }).data.path
            .length === 1 &&
          row.data[
            (cond as { data: { path: [string]; equals: unknown } }).data.path[0]
          ] ===
            (cond as { data: { path: [string]; equals: unknown } }).data.equals,
      ),
    );
  });

  const create = vi
    .fn()
    .mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'arrow-created',
        ...data,
        version: 1,
      }),
    );
  const update = vi
    .fn()
    .mockImplementation(
      async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Record<string, unknown>;
      }) => ({
        id: where.id,
        version: 2,
        ...data,
      }),
    );
  const updateMany = vi.fn().mockResolvedValue({ count: 1 });
  const createEvent = vi.fn().mockResolvedValue({});
  // По умолчанию доска пустая: _max.zIndex = null → resolveCreateZIndex вернёт 0.
  const aggregate = vi
    .fn()
    .mockResolvedValue({ _max: { zIndex: null as number | null } });

  const tx = {
    canvasElement: {
      findFirst: vi.fn(),
      findMany,
      create,
      update,
      updateMany,
      aggregate,
      findFirstOrThrow: vi.fn(),
    },
    canvasEvent: { create: createEvent },
  };

  const prisma = {
    canvasElement: {
      findFirst,
      findMany,
      create,
      update,
      updateMany,
      aggregate,
    },
    canvasEvent: { create: createEvent },
    $transaction: vi.fn(async (fn: any) => fn(tx)),
  };

  const assertMember = vi.fn().mockResolvedValue(undefined);
  const boardsService = { assertMember } as unknown as BoardsService;

  const service = new ElementsService(
    prisma as unknown as PrismaService,
    boardsService,
  );

  return {
    service,
    prisma,
    tx,
    setLinkedArrowRows: (rows: LinkedArrowRow[]) => {
      linkedArrowRows = rows;
    },
    findFirst,
    findMany,
    create,
    update,
    updateMany,
    aggregate,
    findFirstOrThrow: tx.canvasElement.findFirstOrThrow,
    createEvent,
    assertMember,
  };
}

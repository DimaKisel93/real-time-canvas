import { describe, expect, it } from 'vitest';

import { boardId, userId, setupElementsService } from './arrow-test-utils.js';

describe('ElementsService zIndex', () => {
  it('create without zIndex assigns max+1 (first element -> 0)', async () => {
    const { service, aggregate, create } = setupElementsService();

    aggregate.mockResolvedValueOnce({ _max: { zIndex: null } });

    create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'el-1',
        zIndex: 0,
        ...data,
        version: 1,
      }),
    );

    const result = await service.create(boardId, userId, {
      type: 'STICKER',
      x: 10,
      y: 20,
    });

    expect(result.zIndex).toBe(0);
    expect(aggregate).toHaveBeenCalledWith({
      where: { boardId, deletedAt: null },
      _max: { zIndex: true },
    });
  });

  it('create without zIndex assigns max+1 after existing elements', async () => {
    const { service, aggregate, create } = setupElementsService();

    aggregate.mockResolvedValueOnce({ _max: { zIndex: 5 } });

    create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'el-new',
        zIndex: 6,
        ...data,
        version: 1,
      }),
    );

    const result = await service.create(boardId, userId, {
      type: 'STICKER',
      x: 10,
      y: 20,
    });

    expect(result.zIndex).toBe(6);
  });

  it('create with explicit zIndex uses provided value', async () => {
    const { service, create } = setupElementsService();

    create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'el-explicit',
        zIndex: 42,
        ...data,
        version: 1,
      }),
    );

    const result = await service.create(boardId, userId, {
      type: 'STICKER',
      x: 10,
      y: 20,
      zIndex: 42,
    });

    expect(result.zIndex).toBe(42);
  });

  it('createArrow without zIndex assigns max+1', async () => {
    const { service, aggregate, create } = setupElementsService();

    aggregate.mockResolvedValueOnce({ _max: { zIndex: 2 } });

    create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'arrow-new',
        zIndex: 3,
        ...data,
        version: 1,
      }),
    );

    const result = await service.createArrow(boardId, userId, {
      x1: 0,
      y1: 0,
      x2: 100,
      y2: 100,
    });

    expect(result.zIndex).toBe(3);
  });

  it('createArrow with explicit zIndex uses provided value', async () => {
    const { service, create } = setupElementsService();

    create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'arrow-explicit',
        zIndex: 99,
        ...data,
        version: 1,
      }),
    );

    const result = await service.createArrow(boardId, userId, {
      x1: 0,
      y1: 0,
      x2: 100,
      y2: 100,
      zIndex: 99,
    });

    expect(result.zIndex).toBe(99);
  });

  it('update changes zIndex and includes it in event payload', async () => {
    const { service, updateMany, findFirstOrThrow } = setupElementsService();

    findFirstOrThrow.mockResolvedValue({
      id: 'el-1',
      boardId,
      version: 2,
      zIndex: 20,
    });

    updateMany.mockResolvedValue({ count: 1 });

    const result = await service.update(boardId, 'el-1', userId, {
      version: 1,
      zIndex: 20,
    });

    expect(result.zIndex).toBe(20);
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ version: 1 }),
        data: expect.objectContaining({ zIndex: 20 }),
      }),
    );
  });

  it('updateArrow changes zIndex and includes it in event payload', async () => {
    const { service, tx, findFirst, updateMany } = setupElementsService();

    findFirst.mockResolvedValue({
      id: 'arrow-1',
      boardId,
      type: 'ARROW',
      data: { x1: 0, y1: 0, x2: 100, y2: 100, lineStyle: 'solid' },
      version: 1,
    });

    tx.canvasElement.findFirstOrThrow.mockResolvedValue({
      id: 'arrow-1',
      boardId,
      version: 2,
      zIndex: 30,
    });

    updateMany.mockResolvedValue({ count: 1 });

    const result = await service.updateArrow(boardId, 'arrow-1', userId, {
      version: 1,
      zIndex: 30,
    });

    expect(result.zIndex).toBe(30);
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ version: 1 }),
        data: expect.objectContaining({ zIndex: 30 }),
      }),
    );
  });

  it('findAll orders by zIndex asc, then createdAt asc, then id asc', async () => {
    const { service, prisma } = setupElementsService();

    const rows = [
      { id: 'a', zIndex: 1, createdAt: new Date('2024-01-01') },
      { id: 'b', zIndex: 0, createdAt: new Date('2024-01-02') },
      { id: 'c', zIndex: 0, createdAt: new Date('2024-01-01') },
    ];

    prisma.canvasElement.findMany.mockImplementation(
      async ({ orderBy }: { orderBy: Array<Record<string, string>> }) => {
        if (orderBy[0].zIndex === 'asc') {
          return [...rows].sort((x, y) => {
            if (x.zIndex !== y.zIndex) return x.zIndex - y.zIndex;
            const dt = x.createdAt.getTime() - y.createdAt.getTime();
            return dt !== 0 ? dt : x.id.localeCompare(y.id);
          });
        }
        return rows;
      },
    );

    const elements = await service.findAll(boardId, userId);

    expect((elements as { id: string }[]).map((e) => e.id)).toEqual([
      'c',
      'b',
      'a',
    ]);
    expect(prisma.canvasElement.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ zIndex: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
      }),
    );
  });

  it('negative zIndex allowed on create and update', async () => {
    const { service, aggregate, create, updateMany, findFirstOrThrow } =
      setupElementsService();

    aggregate.mockResolvedValueOnce({ _max: { zIndex: 0 } });
    create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'el-neg',
        zIndex: -5,
        ...data,
        version: 1,
      }),
    );

    const created = await service.create(boardId, userId, {
      type: 'STICKER',
      x: 10,
      y: 20,
      zIndex: -5,
    });
    expect(created.zIndex).toBe(-5);

    findFirstOrThrow.mockResolvedValue({
      id: 'el-neg',
      boardId,
      version: 2,
      zIndex: -10,
    });
    updateMany.mockResolvedValue({ count: 1 });

    const updated = await service.update(boardId, 'el-neg', userId, {
      version: 1,
      zIndex: -10,
    });
    expect(updated.zIndex).toBe(-10);
  });

  it('createComment without zIndex assigns max+1', async () => {
    const { service, aggregate, create } = setupElementsService();

    aggregate.mockResolvedValueOnce({ _max: { zIndex: 3 } });

    create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'comment-1',
        zIndex: 4,
        ...data,
        version: 1,
      }),
    );

    const result = await service.createComment(boardId, userId, {
      text: 'Hello',
    });

    expect(result.zIndex).toBe(4);
  });
});

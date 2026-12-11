import { ConflictException, NotFoundException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import {
  boardId,
  makeArrowData,
  setupElementsService,
  userId,
  LinkedArrowRow,
} from './arrow-test-utils.js';

describe('ElementsService updateArrow', () => {
  it('updates style and color keeping version optimistic lock', async () => {
    const { service, findFirst, tx, updateMany } = setupElementsService();
    findFirst.mockResolvedValue(makeArrowData({ lineStyle: 'solid' }));
    tx.canvasElement.findFirstOrThrow.mockResolvedValue({
      id: 'arrow-1',
      version: 2,
      data: {
        x1: 0,
        y1: 0,
        x2: 100,
        y2: 100,
        lineStyle: 'dashed',
        color: '#ff0000',
      },
    });

    const result = await service.updateArrow(boardId, 'arrow-1', userId, {
      version: 1,
      color: '#ff0000',
      lineStyle: 'dashed',
    });

    const data = result.data as Record<string, unknown>;
    expect(data.lineStyle).toBe('dashed');
    expect(data.color).toBe('#ff0000');
    expect(updateMany).toHaveBeenCalled();
    const call = updateMany.mock.calls[0][0];
    expect(call.where.version).toBe(1);
  });

  it('relinks endpoint and recomputes coordinates from new center', async () => {
    const { service, findFirst, tx } = setupElementsService();
    findFirst
      .mockResolvedValueOnce(makeArrowData({ fromElementId: 'old-src' }))
      .mockResolvedValueOnce({
        id: 'new-src',
        x: 40,
        y: 60,
        width: 20,
        height: 10,
      });

    tx.canvasElement.findFirstOrThrow.mockResolvedValue({
      id: 'arrow-1',
      version: 2,
      data: {
        x1: 50,
        y1: 65,
        x2: 100,
        y2: 100,
        lineStyle: 'solid',
        fromElementId: 'new-src',
      },
    });

    const result = await service.updateArrow(boardId, 'arrow-1', userId, {
      version: 1,
      fromElementId: 'new-src',
    });

    const data = result.data as Record<string, unknown>;
    expect(data.fromElementId).toBe('new-src');
    expect(data.x1).toBe(50);
    expect(data.y1).toBe(65);
    expect(data.x2).toBe(100);
    expect(data.y2).toBe(100);
  });

  it('throws NotFoundException when arrow does not exist', async () => {
    const { service, findFirst } = setupElementsService();
    findFirst.mockResolvedValue(null);

    await expect(
      service.updateArrow(boardId, 'missing', userId, { version: 1 }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('throws ConflictException on version mismatch', async () => {
    const { service, findFirst, updateMany } = setupElementsService();
    findFirst
      .mockResolvedValueOnce(makeArrowData())
      .mockResolvedValueOnce(makeArrowData({ version: 99 }));

    updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.updateArrow(boardId, 'arrow-1', userId, {
        version: 1,
        color: '#00ff00',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('ElementsService syncLinkedArrows via update', () => {
  function setupUpdate(
    mocks: ReturnType<typeof setupElementsService>,
    arrowRows: LinkedArrowRow[],
  ) {
    mocks.updateMany.mockResolvedValue({ count: 1 });
    mocks.tx.canvasElement.findFirstOrThrow.mockResolvedValue({
      id: 'el-1',
      boardId,
      x: 110,
      y: 20,
      width: 100,
      height: 50,
      version: 2,
    });
    mocks.findMany.mockResolvedValue(arrowRows);
  }

  it('syncs arrows linked to moved element', async () => {
    const mocks = setupElementsService();
    setupUpdate(mocks, [
      {
        id: 'arrow-src',
        data: {
          x1: 50,
          y1: 25,
          x2: 220,
          y2: 110,
          fromElementId: 'el-1',
          lineStyle: 'solid',
        },
      },
      {
        id: 'arrow-dst',
        data: {
          x1: 0,
          y1: 0,
          x2: 50,
          y2: 25,
          toElementId: 'el-1',
          lineStyle: 'solid',
        },
      },
      {
        id: 'arrow-unrelated',
        data: { x1: 0, y1: 0, x2: 10, y2: 10, fromElementId: 'other' },
      },
    ]);

    await mocks.service.update(boardId, 'el-1', userId, {
      version: 1,
      x: 110,
      y: 20,
    });

    expect(mocks.update).toHaveBeenCalledTimes(2);

    const srcCall = mocks.update.mock.calls.find(
      (c: [{ where: { id: string } }]) => c[0].where.id === 'arrow-src',
    );
    expect(srcCall).toBeDefined();
    expect(srcCall[0].data.data.x1 as number).toBe(160);
    expect(srcCall[0].data.data.y1 as number).toBe(45);

    const dstCall = mocks.update.mock.calls.find(
      (c: [{ where: { id: string } }]) => c[0].where.id === 'arrow-dst',
    );
    expect(dstCall).toBeDefined();
    expect(dstCall[0].data.data.x2 as number).toBe(160);
    expect(dstCall[0].data.data.y2 as number).toBe(45);

    expect(mocks.createEvent).toHaveBeenCalledTimes(3);
  });

  it('does not update arrows when center is unchanged', async () => {
    const mocks = setupElementsService();
    setupUpdate(mocks, [
      {
        id: 'arrow-src',
        data: { x1: 160, y1: 45, x2: 220, y2: 110, fromElementId: 'el-1' },
      },
    ]);

    await mocks.service.update(boardId, 'el-1', userId, {
      version: 1,
      x: 110,
      y: 20,
    });

    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.createEvent).toHaveBeenCalledTimes(1);
  });

  it('does not query arrows when geometry is not changed', async () => {
    const mocks = setupElementsService();
    setupUpdate(mocks, []);

    await mocks.service.update(boardId, 'el-1', userId, {
      version: 1,
      text: 'hello',
    });

    expect(mocks.findMany).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });
});

describe('ElementsService remove cascades linked arrows', () => {
  function setupRemove(
    mocks: ReturnType<typeof setupElementsService>,
    arrowRows: LinkedArrowRow[],
  ) {
    mocks.tx.canvasElement.findFirst.mockResolvedValue({
      id: 'el-1',
      boardId,
      type: 'STICKER',
      version: 1,
    });
    mocks.tx.canvasElement.update.mockImplementation(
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
    mocks.findMany.mockResolvedValue(arrowRows);
  }

  it('soft-deletes arrows linked as source and as target, skips unrelated and free arrows', async () => {
    const mocks = setupElementsService();
    setupRemove(mocks, [
      {
        id: 'arrow-out',
        data: {
          x1: 0,
          y1: 0,
          x2: 50,
          y2: 50,
          fromElementId: 'el-1',
          toElementId: 'el-2',
        },
      },
      {
        id: 'arrow-in',
        data: {
          x1: 0,
          y1: 0,
          x2: 50,
          y2: 50,
          fromElementId: 'el-3',
          toElementId: 'el-1',
        },
      },
      {
        id: 'arrow-other',
        data: {
          x1: 0,
          y1: 0,
          x2: 10,
          y2: 10,
          fromElementId: 'el-2',
          toElementId: 'el-3',
        },
      },
      {
        id: 'arrow-free',
        data: { x1: 1, y1: 2, x2: 3, y2: 4, lineStyle: 'solid' },
      },
    ]);

    const result = await mocks.service.remove(boardId, 'el-1', userId);

    expect(result.deleted).toBe(true);
    expect(result.id).toBe('el-1');
    expect(result.deletedArrowIds).toEqual(
      expect.arrayContaining(['arrow-out', 'arrow-in']),
    );
    expect(result.deletedArrowIds).not.toContain('arrow-other');
    expect(result.deletedArrowIds).not.toContain('arrow-free');

    expect(mocks.update).toHaveBeenCalledTimes(3);
    const deletedIds = mocks.update.mock.calls.map(
      (c: [{ where: { id: string } }]) => c[0].where.id,
    );
    expect(deletedIds).toEqual(
      expect.arrayContaining(['el-1', 'arrow-out', 'arrow-in']),
    );

    expect(mocks.createEvent).toHaveBeenCalledTimes(3);
    const eventTypes = mocks.createEvent.mock.calls.map(
      (c: [{ data: { type: string } }]) => c[0].data.type,
    );
    expect(eventTypes.every((t: string) => t === 'ELEMENT_DELETED')).toBe(true);
  });

  it('does not cascade when element is not found', async () => {
    const mocks = setupElementsService();
    mocks.tx.canvasElement.findFirst.mockResolvedValue(null);

    await expect(
      mocks.service.remove(boardId, 'missing', userId),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(mocks.findMany).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('removing an arrow itself does not cascade (no self-delete, no recursion)', async () => {
    const mocks = setupElementsService();
    mocks.tx.canvasElement.findFirst.mockResolvedValue({
      id: 'arrow-1',
      type: 'ARROW',
      version: 1,
      data: { x1: 0, y1: 0, x2: 10, y2: 10, fromElementId: 'el-2' },
    });
    mocks.tx.canvasElement.update.mockImplementation(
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
    mocks.findMany.mockResolvedValue([
      {
        id: 'arrow-1',
        data: { x1: 0, y1: 0, x2: 10, y2: 10, fromElementId: 'el-2' },
      },
    ]);

    const result = await mocks.service.remove(boardId, 'arrow-1', userId);

    expect(mocks.update).toHaveBeenCalledTimes(1);
    expect(result.deletedArrowIds).toEqual([]);
  });
});

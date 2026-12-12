import { BadRequestException, NotFoundException } from '@nestjs/common';
import { BoardRole } from '../generated/prisma/client.js';
import { describe, expect, it } from 'vitest';

import { boardId, userId, setupElementsService } from './arrow-test-utils.js';

describe('ElementsService createArrow', () => {
  it('creates free arrow from explicit coordinates', async () => {
    const { service, tx, assertMember } = setupElementsService();

    tx.canvasElement.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'arrow-created',
        ...data,
        version: 1,
      }),
    );

    const result = await service.createArrow(boardId, userId, {
      x1: 10,
      y1: 20,
      x2: 110,
      y2: 120,
    });

    const data = result.data as Record<string, unknown>;
    expect(data.x1).toBe(10);
    expect(data.y1).toBe(20);
    expect(data.x2).toBe(110);
    expect(data.y2).toBe(120);
    expect(data.lineStyle).toBe('solid');
    expect(assertMember).toHaveBeenCalledWith(
      boardId,
      userId,
      expect.any(Array),
    );
  });

  it('derives coordinates from linked elements centers', async () => {
    const { service, findFirst } = setupElementsService();

    findFirst
      .mockResolvedValueOnce({ id: 'src', x: 0, y: 0, width: 100, height: 50 })
      .mockResolvedValueOnce({
        id: 'dst',
        x: 200,
        y: 100,
        width: 40,
        height: 20,
      });

    const result = await service.createArrow(boardId, userId, {
      fromElementId: 'src',
      toElementId: 'dst',
    });

    const data = result.data as Record<string, unknown>;
    expect(data.fromElementId).toBe('src');
    expect(data.toElementId).toBe('dst');
    expect(data.x1).toBe(50);
    expect(data.y1).toBe(25);
    expect(data.x2).toBe(220);
    expect(data.y2).toBe(110);
  });

  it('explicit coordinates override linked centers', async () => {
    const { service, findFirst } = setupElementsService();

    findFirst
      .mockResolvedValueOnce({ id: 'src', x: 0, y: 0, width: 100, height: 50 })
      .mockResolvedValueOnce({
        id: 'dst',
        x: 200,
        y: 100,
        width: 40,
        height: 20,
      });

    const result = await service.createArrow(boardId, userId, {
      fromElementId: 'src',
      toElementId: 'dst',
      x1: 5,
      y1: 6,
      x2: 7,
      y2: 8,
    });

    const data = result.data as Record<string, unknown>;
    expect(data.x1).toBe(5);
    expect(data.y1).toBe(6);
    expect(data.x2).toBe(7);
    expect(data.y2).toBe(8);
  });

  it('rejects self-loop', async () => {
    const { service } = setupElementsService();

    await expect(
      service.createArrow(boardId, userId, {
        fromElementId: 'a',
        toElementId: 'a',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects endpoint with only one coordinate', async () => {
    const { service } = setupElementsService();

    await expect(
      service.createArrow(boardId, userId, { x1: 10, x2: 20, y2: 30 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects when no coordinates and no links', async () => {
    const { service } = setupElementsService();

    await expect(
      service.createArrow(boardId, userId, {}),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('throws NotFoundException when endpoint element does not exist', async () => {
    const { service, findFirst } = setupElementsService();
    findFirst.mockResolvedValue(null);

    await expect(
      service.createArrow(boardId, userId, {
        fromElementId: 'missing',
        x2: 1,
        y2: 2,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  describe('restore', () => {
    it('restores a soft-deleted element', async () => {
      const { service, findFirst, tx, assertMember } = setupElementsService();

      findFirst.mockResolvedValue({
        id: 'elem-1',
        boardId,
        type: 'ELEMENT',
        deletedAt: new Date('2024-01-01'),
        version: 3,
      });

      tx.canvasElement.update.mockResolvedValue({
        id: 'elem-1',
        version: 4,
      });

      const result = await service.restore(boardId, 'elem-1', userId);

      expect(result.id).toBe('elem-1');
      expect(result.version).toBe(4);
      expect(assertMember).toHaveBeenCalledWith(boardId, userId, [
        BoardRole.OWNER,
        BoardRole.EDITOR,
      ]);
    });

    it('throws BadRequestException when element is not soft-deleted', async () => {
      const { service, findFirst } = setupElementsService();

      findFirst.mockResolvedValue({
        id: 'elem-1',
        boardId,
        type: 'ELEMENT',
        deletedAt: null,
        version: 3,
      });

      await expect(
        service.restore(boardId, 'elem-1', userId),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('throws NotFoundException when element does not exist', async () => {
      const { service, findFirst } = setupElementsService();

      findFirst.mockResolvedValue(null);

      await expect(
        service.restore(boardId, 'elem-1', userId),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('creates canvas event with restored payload', async () => {
      const { service, findFirst, tx, createEvent } = setupElementsService();

      findFirst.mockResolvedValue({
        id: 'elem-1',
        boardId,
        type: 'ELEMENT',
        deletedAt: new Date('2024-01-01'),
        version: 3,
      });

      tx.canvasElement.update.mockResolvedValue({
        id: 'elem-1',
        version: 4,
      });

      await service.restore(boardId, 'elem-1', userId);

      expect(createEvent).toHaveBeenCalledWith({
        data: {
          boardId,
          elementId: 'elem-1',
          userId,
          type: expect.anything(),
          payload: { restored: true },
          version: 4,
        },
      });
    });
  });
});

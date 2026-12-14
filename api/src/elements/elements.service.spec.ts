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

  describe('rebase', () => {
    it('merges client patch onto current element state', async () => {
      const { service, findFirst, tx, createEvent } = setupElementsService();

      findFirst.mockResolvedValue({
        id: 'elem-1',
        boardId,
        type: 'ELEMENT',
        x: 10,
        y: 20,
        width: 100,
        height: 80,
        rotation: 0,
        zIndex: 5,
        color: '#ff0000',
        text: 'server text',
        data: { serverKey: 'serverValue' },
        deletedAt: null,
        version: 5,
      });

      tx.canvasElement.update.mockResolvedValue({
        id: 'elem-1',
        version: 6,
      });

      const result = await service.rebase(boardId, 'elem-1', userId, {
        x: 100,
        color: '#00ff00',
      });

      expect(result.version).toBe(6);
      expect(tx.canvasElement.update).toHaveBeenCalledWith({
        where: { id: 'elem-1' },
        data: expect.objectContaining({
          x: 100,
          y: 20,
          width: 100,
          height: 80,
          rotation: 0,
          zIndex: 5,
          color: '#00ff00',
          text: 'server text',
          data: { serverKey: 'serverValue' },
          version: { increment: 1 },
        }),
      });
      expect(createEvent).toHaveBeenCalledWith({
        data: expect.objectContaining({
          boardId,
          elementId: 'elem-1',
          userId,
          type: expect.anything(),
          payload: expect.objectContaining({
            x: 100,
            color: '#00ff00',
            y: 20,
          }),
          version: 6,
        }),
      });
    });

    it('shallow merges data when client provides data', async () => {
      const { service, findFirst, tx } = setupElementsService();

      findFirst.mockResolvedValue({
        id: 'elem-1',
        boardId,
        type: 'ARROW',
        x: 0,
        y: 0,
        width: 0,
        height: 0,
        rotation: 0,
        zIndex: 0,
        color: '#000000',
        text: null,
        data: {
          x1: 0,
          y1: 0,
          x2: 100,
          y2: 100,
          serverKey: 'serverValue',
          sharedKey: 'server',
        },
        deletedAt: null,
        version: 5,
      });

      tx.canvasElement.update.mockResolvedValue({ id: 'elem-1', version: 6 });

      await service.rebase(boardId, 'elem-1', userId, {
        data: { x1: 50, sharedKey: 'client' },
      });

      expect(tx.canvasElement.update).toHaveBeenCalledWith({
        where: { id: 'elem-1' },
        data: expect.objectContaining({
          data: {
            x1: 50,
            y1: 0,
            x2: 100,
            y2: 100,
            serverKey: 'serverValue',
            sharedKey: 'client',
          },
        }),
      });
    });

    it('throws NotFoundException when element does not exist', async () => {
      const { service, findFirst } = setupElementsService();

      findFirst.mockResolvedValue(null);

      await expect(
        service.rebase(boardId, 'missing', userId, { x: 10 }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('throws NotFoundException when element is soft-deleted', async () => {
      const { service, findFirst } = setupElementsService();

      findFirst.mockResolvedValue({
        id: 'elem-1',
        boardId,
        type: 'ELEMENT',
        deletedAt: new Date(),
        version: 5,
      });

      await expect(
        service.rebase(boardId, 'elem-1', userId, { x: 10 }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('validates merged data for arrow when data provided', async () => {
      const { service, findFirst } = setupElementsService();

      findFirst.mockResolvedValue({
        id: 'elem-1',
        boardId,
        type: 'ARROW',
        x: 0,
        y: 0,
        width: 0,
        height: 0,
        rotation: 0,
        zIndex: 0,
        color: '#000000',
        text: null,
        data: undefined,
        deletedAt: null,
        version: 5,
      });

      await expect(
        service.rebase(boardId, 'elem-1', userId, { data: { color: '#f00' } }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});

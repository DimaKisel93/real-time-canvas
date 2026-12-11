import { BadRequestException, NotFoundException } from '@nestjs/common';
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
});

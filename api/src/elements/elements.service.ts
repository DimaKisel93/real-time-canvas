import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BoardRole,
  CanvasEventType,
  ElementType,
  type Prisma,
} from '../generated/prisma/client.js';
import { BoardsService } from '../boards/boards.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateElementDto } from './dto/create-element.dto.js';
import { DEFAULT_ARROW_COLOR } from '../constants/elements-color.constants.js';
import type { CreateCommentDto } from './dto/create-comment.dto.js';
import type { CreateArrowDto } from './dto/create-arrow.dto.js';
import type { UpdateArrowDto } from './dto/update-arrow.dto.js';
import type { UpdateElementDto } from './dto/update-element.dto.js';
import type { RebaseElementDto } from './dto/rebase-element.dto.js';

@Injectable()
export class ElementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly boardsService: BoardsService,
  ) {}

  async findAll(boardId: string, userId: string) {
    await this.boardsService.assertMember(boardId, userId);

    return this.prisma.canvasElement.findMany({
      where: { boardId, deletedAt: null },
      // Нижние слои — первыми; равенство zIndex разрешаем порядком создания.
      orderBy: [{ zIndex: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
    });
  }

  async findOne(boardId: string, elementId: string, userId: string) {
    await this.boardsService.assertMember(boardId, userId);
    return this.getActiveElement(boardId, elementId);
  }

  async createComment(boardId: string, userId: string, dto: CreateCommentDto) {
    await this.boardsService.assertMember(boardId, userId, [
      BoardRole.OWNER,
      BoardRole.EDITOR,
    ]);

    const data: Record<string, unknown> = {
      text: dto.text,
      status: dto.status ?? 'open',
    };

    if (dto.parentId) {
      const parent = await this.prisma.canvasElement.findFirst({
        where: { id: dto.parentId, boardId, type: ElementType.COMMENT },
        select: { id: true },
      });

      if (!parent) {
        throw new NotFoundException('Parent comment not found');
      }

      data.parentId = dto.parentId;
    }

    const x = dto.x ?? 0;
    const y = dto.y ?? 0;

    return this.prisma.$transaction(async (tx) => {
      const zIndex = await this.resolveCreateZIndex(tx, boardId, dto.zIndex);
      const element = await tx.canvasElement.create({
        data: {
          boardId,
          createdById: userId,
          type: ElementType.COMMENT,
          x,
          y,
          zIndex,
          text: dto.text,
          data: data as unknown as Prisma.InputJsonValue,
        },
      });

      await tx.canvasEvent.create({
        data: {
          boardId,
          elementId: element.id,
          userId,
          type: CanvasEventType.ELEMENT_CREATED,
          payload: element as unknown as Prisma.InputJsonValue,
          version: element.version,
        },
      });

      return element;
    });
  }

  async resolveComment(boardId: string, commentId: string, userId: string) {
    await this.boardsService.assertMember(boardId, userId, [
      BoardRole.OWNER,
      BoardRole.EDITOR,
    ]);

    const element = await this.prisma.canvasElement.findFirst({
      where: { id: commentId, boardId, type: ElementType.COMMENT },
      select: { id: true, data: true },
    });

    if (!element) {
      throw new NotFoundException('Comment not found');
    }

    const currentData = (element.data as Record<string, unknown> | null) ?? {};
    const nextData = { ...currentData, status: 'resolved' };

    const updated = await this.prisma.canvasElement.update({
      where: { id: commentId },
      data: {
        data: nextData as unknown as Prisma.InputJsonValue,
        version: { increment: 1 },
      },
    });

    await this.prisma.canvasEvent.create({
      data: {
        boardId,
        elementId: commentId,
        userId,
        type: CanvasEventType.ELEMENT_UPDATED,
        payload: { status: 'resolved' } as Prisma.InputJsonValue,
        version: updated.version,
      },
    });

    return { ...updated, data: nextData };
  }

  async create(boardId: string, userId: string, dto: CreateElementDto) {
    await this.boardsService.assertMember(boardId, userId, [
      BoardRole.OWNER,
      BoardRole.EDITOR,
    ]);

    if (dto.data !== undefined) {
      this.validateElementData(dto.type, dto.data);
    }

    return this.prisma.$transaction(async (tx) => {
      const zIndex = await this.resolveCreateZIndex(tx, boardId, dto.zIndex);
      const element = await tx.canvasElement.create({
        data: {
          boardId,
          createdById: userId,
          type: dto.type,
          x: dto.x,
          y: dto.y,
          width: dto.width,
          height: dto.height,
          rotation: dto.rotation,
          zIndex,
          color: dto.color,
          text: dto.text,
          data: dto.data as Prisma.InputJsonValue | undefined,
        },
      });

      await tx.canvasEvent.create({
        data: {
          boardId,
          elementId: element.id,
          userId,
          type: CanvasEventType.ELEMENT_CREATED,
          payload: element as unknown as Prisma.InputJsonValue,
          version: element.version,
        },
      });

      return element;
    });
  }

  async update(
    boardId: string,
    elementId: string,
    userId: string,
    dto: UpdateElementDto,
  ) {
    await this.boardsService.assertMember(boardId, userId, [
      BoardRole.OWNER,
      BoardRole.EDITOR,
    ]);

    const { version, ...patch } = dto;

    if (patch.data !== undefined) {
      const current = await this.prisma.canvasElement.findFirst({
        where: { id: elementId, boardId },
        select: { type: true },
      });
      if (current) {
        this.validateElementData(current.type, patch.data);
      }
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.canvasElement.updateMany({
        where: {
          id: elementId,
          boardId,
          deletedAt: null,
          version,
        },
        data: {
          ...patch,
          data: patch.data as Prisma.InputJsonValue | undefined,
          version: { increment: 1 },
        },
      });

      if (updated.count === 0) {
        return null;
      }

      const element = await tx.canvasElement.findFirstOrThrow({
        where: { id: elementId, boardId },
      });

      const eventType =
        patch.x !== undefined || patch.y !== undefined
          ? CanvasEventType.ELEMENT_MOVED
          : CanvasEventType.ELEMENT_UPDATED;

      await tx.canvasEvent.create({
        data: {
          boardId,
          elementId,
          userId,
          type: eventType,
          payload: patch as Prisma.InputJsonValue,
          version: element.version,
        },
      });

      if (
        patch.x !== undefined ||
        patch.y !== undefined ||
        patch.width !== undefined ||
        patch.height !== undefined
      ) {
        await this.syncLinkedArrows(tx, boardId, userId, elementId, element);
      }

      return element;
    });

    if (!result) {
      const current = await this.prisma.canvasElement.findFirst({
        where: { id: elementId, boardId, deletedAt: null },
      });

      if (!current) {
        throw new NotFoundException('Element not found');
      }

      throw new ConflictException({
        message: 'Version conflict — rebase required',
        current,
      });
    }

    return result;
  }

  async remove(boardId: string, elementId: string, userId: string) {
    await this.boardsService.assertMember(boardId, userId, [
      BoardRole.OWNER,
      BoardRole.EDITOR,
    ]);

    const result = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.canvasElement.findFirst({
        where: { id: elementId, boardId, deletedAt: null },
      });

      if (!existing) {
        return null;
      }

      const element = await tx.canvasElement.update({
        where: { id: elementId },
        data: {
          deletedAt: new Date(),
          version: { increment: 1 },
        },
      });

      await tx.canvasEvent.create({
        data: {
          boardId,
          elementId,
          userId,
          type: CanvasEventType.ELEMENT_DELETED,
          payload: { id: elementId },
          version: element.version,
        },
      });

      const deletedArrowIds = await this.deleteLinkedArrows(
        tx,
        boardId,
        userId,
        elementId,
      );

      return { element, deletedArrowIds };
    });

    if (!result) {
      throw new NotFoundException('Element not found');
    }

    return {
      deleted: true,
      id: elementId,
      version: result.element.version,
      deletedArrowIds: result.deletedArrowIds,
    };
  }

  async createArrow(boardId: string, userId: string, dto: CreateArrowDto) {
    await this.boardsService.assertMember(boardId, userId, [
      BoardRole.OWNER,
      BoardRole.EDITOR,
    ]);

    if (dto.fromElementId && dto.fromElementId === dto.toElementId) {
      throw new BadRequestException(
        'Arrow cannot connect an element to itself',
      );
    }

    const source = dto.fromElementId
      ? await this.assertArrowEndpoint(boardId, dto.fromElementId, 'Source')
      : null;
    const target = dto.toElementId
      ? await this.assertArrowEndpoint(boardId, dto.toElementId, 'Target')
      : null;

    const start = this.deriveEndpoint(dto.x1, dto.y1, source, 'x1/y1');
    const end = this.deriveEndpoint(dto.x2, dto.y2, target, 'x2/y2');

    const data: Record<string, unknown> = {
      x1: start.x,
      y1: start.y,
      x2: end.x,
      y2: end.y,
      lineStyle: dto.lineStyle ?? 'solid',
    };

    if (dto.fromElementId) {
      data.fromElementId = dto.fromElementId;
    }
    if (dto.toElementId) {
      data.toElementId = dto.toElementId;
    }
    if (dto.color) {
      data.color = dto.color;
    }

    return this.prisma.$transaction(async (tx) => {
      const zIndex = await this.resolveCreateZIndex(tx, boardId, dto.zIndex);
      const element = await tx.canvasElement.create({
        data: {
          boardId,
          createdById: userId,
          type: ElementType.ARROW,
          x: start.x,
          y: start.y,
          width: 0,
          height: 0,
          rotation: 0,
          zIndex,
          color: dto.color ?? DEFAULT_ARROW_COLOR,
          text: '',
          data: data as Prisma.InputJsonValue,
        },
      });

      await tx.canvasEvent.create({
        data: {
          boardId,
          elementId: element.id,
          userId,
          type: CanvasEventType.ELEMENT_CREATED,
          payload: element as unknown as Prisma.InputJsonValue,
          version: element.version,
        },
      });

      return element;
    });
  }

  async updateArrow(
    boardId: string,
    arrowId: string,
    userId: string,
    dto: UpdateArrowDto,
  ) {
    await this.boardsService.assertMember(boardId, userId, [
      BoardRole.OWNER,
      BoardRole.EDITOR,
    ]);

    const arrow = await this.prisma.canvasElement.findFirst({
      where: { id: arrowId, boardId, type: ElementType.ARROW },
      select: { id: true, data: true, version: true },
    });

    if (!arrow) {
      throw new NotFoundException('Arrow not found');
    }

    const currentData = (arrow.data as Record<string, unknown> | null) ?? {};
    const nextData: Record<string, unknown> = { ...currentData };

    if (
      dto.fromElementId !== undefined &&
      dto.fromElementId === (dto.toElementId ?? currentData.toElementId)
    ) {
      throw new BadRequestException(
        'Arrow cannot connect an element to itself',
      );
    }

    const source =
      dto.fromElementId !== undefined
        ? await this.assertArrowEndpoint(boardId, dto.fromElementId, 'Source')
        : null;
    const target =
      dto.toElementId !== undefined
        ? await this.assertArrowEndpoint(boardId, dto.toElementId, 'Target')
        : null;

    const start =
      dto.x1 !== undefined || dto.y1 !== undefined
        ? {
            x: dto.x1 ?? (currentData.x1 as number),
            y: dto.y1 ?? (currentData.y1 as number),
          }
        : source
          ? this.centerOf(source)
          : { x: currentData.x1 as number, y: currentData.y1 as number };
    const end =
      dto.x2 !== undefined || dto.y2 !== undefined
        ? {
            x: dto.x2 ?? (currentData.x2 as number),
            y: dto.y2 ?? (currentData.y2 as number),
          }
        : target
          ? this.centerOf(target)
          : { x: currentData.x2 as number, y: currentData.y2 as number };

    nextData.x1 = start.x;
    nextData.y1 = start.y;
    nextData.x2 = end.x;
    nextData.y2 = end.y;

    if (dto.fromElementId !== undefined) {
      nextData.fromElementId = dto.fromElementId;
    }
    if (dto.toElementId !== undefined) {
      nextData.toElementId = dto.toElementId;
    }
    if (dto.color !== undefined) {
      nextData.color = dto.color;
    }
    if (dto.lineStyle !== undefined) {
      nextData.lineStyle = dto.lineStyle;
    }

    const eventPayload: Record<string, unknown> = { ...nextData };
    if (dto.zIndex !== undefined) {
      eventPayload.zIndex = dto.zIndex;
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.canvasElement.updateMany({
        where: {
          id: arrowId,
          boardId,
          deletedAt: null,
          version: dto.version,
        },
        data: {
          x: start.x,
          y: start.y,
          ...(dto.zIndex !== undefined ? { zIndex: dto.zIndex } : {}),
          data: nextData as Prisma.InputJsonValue,
          version: { increment: 1 },
        },
      });

      if (updated.count === 0) {
        return null;
      }

      const element = await tx.canvasElement.findFirstOrThrow({
        where: { id: arrowId, boardId },
      });

      await tx.canvasEvent.create({
        data: {
          boardId,
          elementId: arrowId,
          userId,
          type: CanvasEventType.ELEMENT_UPDATED,
          payload: eventPayload as Prisma.InputJsonValue,
          version: element.version,
        },
      });

      return element;
    });

    if (!result) {
      const current = await this.prisma.canvasElement.findFirst({
        where: { id: arrowId, boardId, deletedAt: null },
      });

      if (!current) {
        throw new NotFoundException('Arrow not found');
      }

      throw new ConflictException({
        message: 'Version conflict — rebase required',
        current,
      });
    }

    return { ...result, data: nextData };
  }

  /**
   * Явный `zIndex` используем как есть (дубли допустимы — порядок разрешает
   * сортировка выдачи). Без него новый элемент кладём поверх: max + 1
   * по активным элементам доски, 0 для пустой доски.
   */
  private async resolveCreateZIndex(
    tx: Prisma.TransactionClient,
    boardId: string,
    explicitZIndex: number | undefined,
  ): Promise<number> {
    if (explicitZIndex !== undefined) {
      return explicitZIndex;
    }

    const agg = await tx.canvasElement.aggregate({
      where: { boardId, deletedAt: null },
      _max: { zIndex: true },
    });

    return (agg._max.zIndex ?? -1) + 1;
  }

  private async getActiveElement(boardId: string, elementId: string) {
    const element = await this.prisma.canvasElement.findFirst({
      where: { id: elementId, boardId, deletedAt: null },
    });

    if (!element) {
      throw new NotFoundException('Element not found');
    }

    return element;
  }

  private validateElementData(
    type: ElementType,
    data: Record<string, unknown>,
  ) {
    if (type === ElementType.ARROW) {
      const requiredCoords = ['x1', 'y1', 'x2', 'y2'];
      for (const key of requiredCoords) {
        if (typeof data[key] !== 'number') {
          throw new BadRequestException(
            `For ARROW elements, data must contain numeric field "${key}"`,
          );
        }
      }
    } else if (type === ElementType.COMMENT) {
      if (data.parentId !== undefined && typeof data.parentId !== 'string') {
        throw new BadRequestException(
          'For COMMENT elements, data.parentId must be a string',
        );
      }
      if (
        typeof data.status !== 'undefined' &&
        data.status !== 'open' &&
        data.status !== 'resolved'
      ) {
        throw new BadRequestException(
          'For COMMENT elements, data.status must be "open" or "resolved"',
        );
      }
    }
  }

  private async assertArrowEndpoint(
    boardId: string,
    elementId: string,
    label: 'Source' | 'Target',
  ) {
    const element = await this.prisma.canvasElement.findFirst({
      where: { id: elementId, boardId, deletedAt: null },
      select: { id: true, x: true, y: true, width: true, height: true },
    });

    if (!element) {
      throw new NotFoundException(`${label} element not found on board`);
    }

    return element;
  }

  private centerOf(element: {
    x: number;
    y: number;
    width: number;
    height: number;
  }) {
    return {
      x: element.x + element.width / 2,
      y: element.y + element.height / 2,
    };
  }

  private deriveEndpoint(
    x: number | undefined,
    y: number | undefined,
    linked: { x: number; y: number; width: number; height: number } | null,
    coordLabel: string,
  ) {
    if (x !== undefined && y !== undefined) {
      return { x, y };
    }

    if (x !== undefined || y !== undefined) {
      throw new BadRequestException(
        `Provide both ${coordLabel} coordinates or link an element`,
      );
    }

    if (linked) {
      return this.centerOf(linked);
    }

    throw new BadRequestException(
      `Provide ${coordLabel} coordinates or a linked element id`,
    );
  }

  /**
   * Фильтр стрелок, привязанных к элементу: линки лежат в JSON-поле `data`
   * (`fromElementId` / `toElementId`), поэтому фильтрация выполняется в БД,
   * а не в памяти приложения.
   */
  private linkedArrowsWhere(
    boardId: string,
    elementId: string,
  ): Prisma.CanvasElementWhereInput {
    return {
      boardId,
      type: ElementType.ARROW,
      deletedAt: null,
      OR: [
        { data: { path: ['fromElementId'], equals: elementId } },
        { data: { path: ['toElementId'], equals: elementId } },
      ],
    };
  }

  /** Пересчитывает концы стрелок, привязанных к перемещённому/изменённому элементу. */
  private async syncLinkedArrows(
    tx: Prisma.TransactionClient,
    boardId: string,
    userId: string,
    elementId: string,
    element: { x: number; y: number; width: number; height: number },
  ) {
    const linked = await tx.canvasElement.findMany({
      where: this.linkedArrowsWhere(boardId, elementId),
      select: { id: true, data: true },
    });

    for (const arrow of linked) {
      const data = (arrow.data as Record<string, unknown> | null) ?? {};

      const nextData: Record<string, unknown> = { ...data };
      const center = this.centerOf(element);
      if (data.fromElementId === elementId) {
        nextData.x1 = center.x;
        nextData.y1 = center.y;
      }
      if (data.toElementId === elementId) {
        nextData.x2 = center.x;
        nextData.y2 = center.y;
      }

      const startUnchanged = nextData.x1 === data.x1 && nextData.y1 === data.y1;
      const endUnchanged = nextData.x2 === data.x2 && nextData.y2 === data.y2;
      if (startUnchanged && endUnchanged) {
        continue;
      }

      const updated = await tx.canvasElement.update({
        where: { id: arrow.id },
        data: {
          data: nextData as Prisma.InputJsonValue,
          version: { increment: 1 },
        },
      });

      await tx.canvasEvent.create({
        data: {
          boardId,
          elementId: arrow.id,
          userId,
          type: CanvasEventType.ELEMENT_UPDATED,
          payload: nextData as Prisma.InputJsonValue,
          version: updated.version,
        },
      });
    }
  }

  /** Каскадно soft-delete'ит стрелки, связанные с удаляемым элементом. */
  private async deleteLinkedArrows(
    tx: Prisma.TransactionClient,
    boardId: string,
    userId: string,
    elementId: string,
  ): Promise<string[]> {
    const linked = await tx.canvasElement.findMany({
      where: this.linkedArrowsWhere(boardId, elementId),
      select: { id: true, data: true },
    });

    const deletedArrowIds: string[] = [];

    for (const arrow of linked) {
      // Страхуемся от повторного удаления самой стрелки при её собственном remove().
      if (arrow.id === elementId) {
        continue;
      }

      const data = (arrow.data as Record<string, unknown> | null) ?? {};
      if (data.fromElementId !== elementId && data.toElementId !== elementId) {
        continue;
      }

      const updated = await tx.canvasElement.update({
        where: { id: arrow.id },
        data: {
          deletedAt: new Date(),
          version: { increment: 1 },
        },
      });

      await tx.canvasEvent.create({
        data: {
          boardId,
          elementId: arrow.id,
          userId,
          type: CanvasEventType.ELEMENT_DELETED,
          payload: {
            id: arrow.id,
            causeElementId: elementId,
          } as Prisma.InputJsonValue,
          version: updated.version,
        },
      });

      deletedArrowIds.push(arrow.id);
    }

    return deletedArrowIds;
  }
  async restore(boardId: string, elementId: string, userId: string) {
    await this.boardsService.assertMember(boardId, userId, [
      BoardRole.OWNER,
      BoardRole.EDITOR,
    ]);

    const element = await this.prisma.canvasElement.findFirst({
      where: { id: elementId, boardId },
    });

    if (!element) {
      throw new NotFoundException('Element not found');
    }

    if (!element.deletedAt) {
      throw new BadRequestException('Element is not soft-deleted');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.canvasElement.update({
        where: { id: elementId },
        data: {
          deletedAt: null,
          version: { increment: 1 },
        },
      });

      await tx.canvasEvent.create({
        data: {
          boardId,
          elementId,
          userId,
          type: CanvasEventType.ELEMENT_RESTORED,
          payload: { restored: true } as Prisma.InputJsonValue,
          version: result.version,
        },
      });

      return result;
    });

    return updated;
  }

  async rebase(
    boardId: string,
    elementId: string,
    userId: string,
    dto: RebaseElementDto,
  ) {
    await this.boardsService.assertMember(boardId, userId, [
      BoardRole.OWNER,
      BoardRole.EDITOR,
    ]);

    const current = await this.prisma.canvasElement.findFirst({
      where: { id: elementId, boardId, deletedAt: null },
    });

    if (!current || current.deletedAt) {
      throw new NotFoundException('Element not found');
    }

    const merged: Record<string, unknown> = {
      x: dto.x ?? current.x,
      y: dto.y ?? current.y,
      width: dto.width ?? current.width,
      height: dto.height ?? current.height,
      rotation: dto.rotation ?? current.rotation,
      zIndex: dto.zIndex ?? current.zIndex,
      color: dto.color ?? current.color,
      text: dto.text ?? current.text,
    };

    const mergedData: Record<string, unknown> | undefined =
      dto.data !== undefined
        ? { ...(current.data as Record<string, unknown>), ...dto.data }
        : (current.data as Record<string, unknown> | undefined);

    if (mergedData !== undefined) {
      merged.data = mergedData;
    }

    if (
      (current.type === ElementType.ARROW ||
        current.type === ElementType.COMMENT) &&
      mergedData !== undefined
    ) {
      this.validateElementData(current.type, mergedData);
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.canvasElement.update({
        where: { id: elementId },
        data: {
          ...merged,
          version: { increment: 1 },
        },
      });

      await tx.canvasEvent.create({
        data: {
          boardId,
          elementId,
          userId,
          type: CanvasEventType.ELEMENT_UPDATED,
          payload: merged as Prisma.InputJsonValue,
          version: updated.version,
        },
      });

      return updated;
    });

    return result;
  }
}

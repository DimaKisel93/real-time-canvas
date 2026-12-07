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
import type { CreateCommentDto } from './dto/create-comment.dto.js';
import type { UpdateElementDto } from './dto/update-element.dto.js';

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
      orderBy: { createdAt: 'asc' },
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
      const element = await tx.canvasElement.create({
        data: {
          boardId,
          createdById: userId,
          type: ElementType.COMMENT,
          x,
          y,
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

      return element;
    });

    if (!result) {
      throw new NotFoundException('Element not found');
    }

    return { deleted: true, id: elementId, version: result.version };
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
}

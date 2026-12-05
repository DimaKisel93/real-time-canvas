import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BoardsService } from '../boards/boards.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CanvasEvent } from '../generated/prisma/client.js';
import type { EventsQueryDto } from './dto/events-query.dto.js';

export interface PaginatedEvents {
  events: CanvasEvent[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

@Injectable()
export class EventsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly boardsService: BoardsService,
  ) {}

  async findAll(
    boardId: string,
    userId: string,
    query: EventsQueryDto,
  ): Promise<PaginatedEvents> {
    await this.boardsService.assertMember(boardId, userId);

    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const skip = (page - 1) * limit;

    const [events, total] = await this.prisma.$transaction([
      this.prisma.canvasEvent.findMany({
        where: { boardId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          user: {
            select: { id: true, email: true, displayName: true },
          },
        },
      }),
      this.prisma.canvasEvent.count({ where: { boardId } }),
    ]);

    return {
      events,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(
    boardId: string,
    eventId: string,
    userId: string,
  ): Promise<CanvasEvent> {
    await this.boardsService.assertMember(boardId, userId);

    const event = await this.prisma.canvasEvent.findFirst({
      where: { id: eventId, boardId },
    });

    if (!event) {
      throw new NotFoundException('Event not found');
    }

    return event;
  }
}

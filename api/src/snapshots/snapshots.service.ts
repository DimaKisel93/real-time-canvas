import {
  Injectable,
  NotFoundException,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import { BoardsService } from '../boards/boards.service.js';
import { QueueService, QueueName } from '../queue/queue.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { type Prisma, CanvasEventType } from '../generated/prisma/client.js';

@Injectable()
export class SnapshotsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SnapshotsService.name);

  constructor(
    private readonly boardsService: BoardsService,
    private readonly queueService: QueueService,
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit() {
    this.logger.log('SnapshotsService initialized');
    void this.registerWorker();
  }

  onModuleDestroy() {
    this.logger.log('SnapshotsService destroyed');
  }

  private async registerWorker() {
    await this.queueService.startWorker(QueueName.SNAPSHOTS, async (job) => {
      const { boardId, userId } = job.data as {
        boardId: string;
        userId: string;
      };
      await this.processSnapshot(boardId, userId);
    });
  }

  async createSnapshot(boardId: string, userId: string) {
    this.logger.log(
      `Snapshot requested for board ${boardId} by user ${userId}`,
    );

    await this.queueService.addJob(
      QueueName.SNAPSHOTS,
      'create-snapshot',
      { boardId, userId },
      { attempts: 3, backoff: { type: 'exponential', delay: 5000 } },
    );

    this.logger.log(
      `Snapshot job added to queue SNAPSHOTS for board ${boardId}`,
    );
  }

  private async processSnapshot(boardId: string, userId: string) {
    this.logger.log(`Processing snapshot for board ${boardId}`);

    const elements = await this.prisma.canvasElement.findMany({
      where: { boardId, deletedAt: null },
      orderBy: { createdAt: 'asc' },
    });

    const members = await this.prisma.boardMember.findMany({
      where: { boardId },
      select: { userId: true, role: true },
    });

    const lastSnapshot = await this.prisma.canvasSnapshot.findFirst({
      where: { boardId },
      orderBy: { sequence: 'desc' },
      select: { sequence: true },
    });
    const nextSequence = (lastSnapshot?.sequence ?? 0) + 1;

    const state = {
      elements: elements.map((el) => ({
        id: el.id,
        type: el.type,
        x: el.x,
        y: el.y,
        width: el.width,
        height: el.height,
        rotation: el.rotation,
        color: el.color,
        text: el.text,
        data: el.data,
        createdById: el.createdById,
        version: el.version,
        createdAt: el.createdAt,
        updatedAt: el.updatedAt,
      })),
      members,
    };

    await this.prisma.canvasSnapshot.create({
      data: {
        boardId,
        sequence: nextSequence,
        state: state as unknown as Prisma.InputJsonValue,
      },
    });

    this.logger.log(
      `Snapshot #${nextSequence} created for board ${boardId} (requested by ${userId})`,
    );
  }

  async getRestoredState(boardId: string, userId: string) {
    await this.boardsService.assertMember(boardId, userId);

    const snapshot = await this.prisma.canvasSnapshot.findFirst({
      where: { boardId },
      orderBy: { sequence: 'desc' },
    });

    if (!snapshot) {
      throw new NotFoundException('No snapshot found for board');
    }

    const state = snapshot.state as {
      elements: Array<{ id: string } & Record<string, unknown>>;
      members: Array<{ userId: string; role: string }>;
    };

    const events = await this.prisma.canvasEvent.findMany({
      where: { boardId, createdAt: { gt: snapshot.createdAt } },
      orderBy: { createdAt: 'asc' },
    });

    const elementsById = new Map<
      string,
      { id: string } & Record<string, unknown>
    >(state.elements.map((el) => [el.id, el]));

    for (const event of events) {
      if (event.type === CanvasEventType.ELEMENT_CREATED) {
        const el = event.payload as { id: string } & Record<string, unknown>;
        if (el && typeof el.id === 'string') {
          elementsById.set(el.id, el);
        }
      } else if (event.type === CanvasEventType.ELEMENT_DELETED) {
        elementsById.delete(event.elementId as string);
      } else {
        const el = elementsById.get(event.elementId as string);
        if (el) {
          Object.assign(el, event.payload as Record<string, unknown>);
        }
      }
    }

    return {
      sequence: snapshot.sequence,
      elements: Array.from(elementsById.values()),
      members: state.members,
    };
  }

  async getSnapshots(boardId: string) {
    return this.prisma.canvasSnapshot.findMany({
      where: { boardId },
      orderBy: { sequence: 'desc' },
    });
  }

  async getLatestSnapshot(boardId: string) {
    return this.prisma.canvasSnapshot.findFirst({
      where: { boardId },
      orderBy: { sequence: 'desc' },
    });
  }
}

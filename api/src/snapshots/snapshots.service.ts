import {
  Injectable,
  NotFoundException,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import * as cron from 'node-cron';
import { BoardsService } from '../boards/boards.service.js';
import { QueueService, QueueName } from '../queue/queue.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { type Prisma, CanvasEventType } from '../generated/prisma/client.js';

@Injectable()
export class SnapshotsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SnapshotsService.name);

  private readonly compactionCronPattern = '0 * * * *';
  private compactionTask?: cron.ScheduledTask;

  constructor(
    private readonly boardsService: BoardsService,
    private readonly queueService: QueueService,
    private readonly prisma: PrismaService,
  ) {}

  private async runCompactionAll() {
    try {
      const boards = await this.prisma.board.findMany({ select: { id: true } });
      for (const board of boards) {
        try {
          await this.compactBoard(board.id);
        } catch (err) {
          this.logger.error(`Compaction failed for board ${board.id}`, err);
        }
      }
    } catch (err) {
      this.logger.error('Compaction cycle failed', err);
    }
  }

  async onModuleInit() {
    this.logger.log('SnapshotsService initialized');
    await this.registerWorker();
    await this.startPeriodicCompaction();
  }

  onModuleDestroy() {
    this.logger.log('SnapshotsService destroyed');
    if (this.compactionTask) {
      this.compactionTask.stop();
    }
  }

  private async registerWorker() {
    await this.queueService.startWorker(QueueName.SNAPSHOTS, async (job) => {
      const { boardId, userId } = job.data as {
        boardId: string;
        userId: string;
      };
      await this.processSnapshot(boardId, userId);
    });

    await this.queueService.startWorker(QueueName.COMPACTION, async (job) => {
      const { boardId } = job.data as { boardId: string };
      await this.compactBoard(boardId);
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
      orderBy: [{ zIndex: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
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
        zIndex: el.zIndex,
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
      select: { sequence: true, state: true, createdAt: true },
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
      { id: string; zIndex?: number } & Record<string, unknown>
    >(state.elements.map((el) => [el.id, el]));

    for (const event of events) {
      if (event.type === CanvasEventType.ELEMENT_CREATED) {
        const el = event.payload as { id: string; zIndex?: number } & Record<
          string,
          unknown
        >;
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

    // После replay восстанавливаем сортировку по слоям, чтобы UI отрисовала их в правильном порядке.
    state.elements = Array.from(elementsById.values()).sort((a, b) => {
      const az = a.zIndex ?? 0;
      const bz = b.zIndex ?? 0;
      if (az !== bz) return az - bz;

      // createdAt может быть Date или ISO-строкой
      const at = a.createdAt
        ? new Date(a.createdAt as string | Date).getTime()
        : 0;
      const bt = b.createdAt
        ? new Date(b.createdAt as string | Date).getTime()
        : 0;
      if (at !== bt) return at - bt;

      return a.id.localeCompare(b.id);
    });

    return {
      sequence: snapshot.sequence,
      elements: Array.from(elementsById.values()),
      members: state.members,
    };
  }

  async compactBoard(boardId: string) {
    await this.processSnapshot(boardId, 'system');
    const newSnapshot = await this.prisma.canvasSnapshot.findFirst({
      where: { boardId },
      orderBy: { sequence: 'desc' },
    });
    if (newSnapshot) {
      await this.prisma.canvasEvent.deleteMany({
        where: { boardId, createdAt: { lte: newSnapshot.createdAt } },
      });
      this.logger.log(
        `Compacted board ${boardId}: deleted events up to snapshot #${newSnapshot.sequence}`,
      );
    }
  }

  /**
   * Периодический внешний планировщик (node-cron) для компакции.
   * Запускает compactBoard для всех досок каждый час в 0-й минут.
   * Паттерн: "0 * * * *" (каждый час, 0-я минута).
   */
  async startPeriodicCompaction() {
    if (this.compactionTask) {
      this.logger.log('Periodic compaction cron task already running');
      return;
    }

    void this.runCompactionAll();

    this.compactionTask = cron.schedule(
      this.compactionCronPattern,
      async () => {
        this.logger.log('Periodic compaction triggered by cron');
        void this.runCompactionAll();
      },
    );

    this.compactionTask.start();
    this.logger.log(
      `Periodic compaction cron started (pattern: ${this.compactionCronPattern})`,
    );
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

  /**
   * Undo: возвращает состояние до последнего действия.
   * Если есть предыдущий снапшот — возвращает его.
   * Иначе отменяет последнее событие (reverse-replay).
   */
  async undo(boardId: string, userId: string) {
    await this.boardsService.assertMember(boardId, userId);

    const currentState = await this.getRestoredState(boardId, userId);

    const allSnapshots = await this.prisma.canvasSnapshot.findMany({
      where: { boardId },
      orderBy: { sequence: 'asc' },
    });

    const currentSnapshotIndex = allSnapshots.findIndex(
      (s) => s.sequence === currentState.sequence,
    );

    if (currentSnapshotIndex <= 0) {
      return currentState;
    }

    const prevSnapshot = allSnapshots[currentSnapshotIndex - 1];
    const prevState = await this.prisma.canvasSnapshot.findFirst({
      where: { boardId, sequence: prevSnapshot.sequence },
    });

    if (!prevState) {
      return currentState;
    }

    const prevStateTyped = prevState.state as {
      elements: Array<{ id: string } & Record<string, unknown>>;
      members: Array<{ userId: string; role: string }>;
    };

    return {
      sequence: prevState.sequence,
      elements: prevStateTyped.elements,
      members: prevStateTyped.members,
    };
  }

  /**
   * Redo: возвращает состояние после отмененного действия.
   * Если есть следующий снапшот — возвращает его состояние.
   * Если следующего снапшота нет — возвращает текущее состояние.
   */
  async redo(boardId: string, userId: string) {
    await this.boardsService.assertMember(boardId, userId);

    const currentState = await this.getRestoredState(boardId, userId);

    const allSnapshots = await this.prisma.canvasSnapshot.findMany({
      where: { boardId },
      orderBy: { sequence: 'asc' },
    });

    const currentSnapshotIndex = allSnapshots.findIndex(
      (s) => s.sequence === currentState.sequence,
    );

    if (currentSnapshotIndex >= allSnapshots.length - 1) {
      return currentState;
    }

    const nextSnapshot = allSnapshots[currentSnapshotIndex + 1];
    const nextState = await this.prisma.canvasSnapshot.findFirst({
      where: { boardId, sequence: nextSnapshot.sequence },
    });

    if (!nextState) {
      return currentState;
    }

    const nextStateTyped = nextState.state as {
      elements: Array<{ id: string } & Record<string, unknown>>;
      members: Array<{ userId: string; role: string }>;
    };

    return {
      sequence: nextState.sequence,
      elements: nextStateTyped.elements,
      members: nextStateTyped.members,
    };
  }
}

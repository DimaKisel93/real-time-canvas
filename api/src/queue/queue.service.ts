import { Injectable, OnModuleDestroy, Logger } from '@nestjs/common';
import { type Job, type JobsOptions, Queue, Worker } from 'bullmq';
import { RedisService } from '../redis/redis.service.js';

export enum QueueName {
  SNAPSHOTS = 'snapshots',
  COMPACTION = 'compaction',
  EMAIL = 'email',
}

@Injectable()
export class QueueService implements OnModuleDestroy {
  private readonly logger = new Logger(QueueService.name);
  private readonly queues: Map<QueueName, Queue> = new Map();
  private readonly workers: Map<QueueName, Worker> = new Map();

  constructor(private readonly redis: RedisService) {
    this.setupQueues();
  }

  private setupQueues() {
    const connection = this.redis.getClient();

    const queues: QueueName[] = [
      QueueName.SNAPSHOTS,
      QueueName.COMPACTION,
      QueueName.EMAIL,
    ];
    for (const name of queues) {
      const queue = new Queue(name, { connection });
      this.queues.set(name, queue);
      this.logger.log(`Queue '${name}' initialized`);
    }
  }

  getQueue(name: QueueName): Queue {
    const queue = this.queues.get(name);
    if (!queue) {
      throw new Error(`Queue '${name}' not found`);
    }
    return queue;
  }

  async addJob(
    name: QueueName,
    jobName: string,
    data: Record<string, unknown>,
    opts?: JobsOptions,
  ) {
    const queue = this.getQueue(name);
    await queue.add(jobName, data, opts);
    this.logger.log(`Job '${jobName}' added to queue '${name}'`);
  }

  async startWorker(name: QueueName, processor: (job: Job) => Promise<void>) {
    const connection = this.redis.getClient();
    const worker = new Worker(name, processor, { connection });
    this.workers.set(name, worker);
    this.logger.log(`Worker '${name}' started`);
  }

  async pauseWorker(name: QueueName) {
    const worker = this.workers.get(name);
    if (worker) {
      await worker.pause();
      this.logger.log(`Worker '${name}' paused`);
    }
  }

  async resumeWorker(name: QueueName) {
    const worker = this.workers.get(name);
    if (worker) {
      await worker.resume();
      this.logger.log(`Worker '${name}' resumed`);
    }
  }

  async getQueueStatus(name: QueueName) {
    return this.getQueue(name).getJobCounts();
  }

  async getAllQueueStatuses() {
    return {
      snapshots: await this.getQueueStatus(QueueName.SNAPSHOTS),
      compaction: await this.getQueueStatus(QueueName.COMPACTION),
      email: await this.getQueueStatus(QueueName.EMAIL),
    };
  }

  async clearQueue(name: QueueName) {
    const queue = this.getQueue(name);
    await queue.obliterate({ force: true });
    this.logger.log(`Queue '${name}' cleared`);
  }

  async onModuleDestroy() {
    for (const [name, worker] of this.workers.entries()) {
      await worker.close();
      this.logger.log(`Worker '${name}' closed`);
    }
    for (const [name, queue] of this.queues.entries()) {
      await queue.close();
      this.logger.log(`Queue '${name}' closed`);
    }
  }
}

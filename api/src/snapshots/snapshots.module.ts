import { Module } from '@nestjs/common';
import { QueueModule } from '../queue/queue.module.js';
import { SnapshotsService } from './snapshots.service.js';
import { SnapshotsController } from './snapshots.controller.js';

@Module({
  imports: [QueueModule],
  controllers: [SnapshotsController],
  providers: [SnapshotsService],
  exports: [SnapshotsService],
})
export class SnapshotsModule {}

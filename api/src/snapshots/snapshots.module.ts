import { Module } from '@nestjs/common';
import { QueueModule } from '../queue/queue.module.js';
import { SnapshotsService } from './snapshots.service.js';

@Module({
  imports: [QueueModule],
  providers: [SnapshotsService],
  exports: [SnapshotsService],
})
export class SnapshotsModule {}

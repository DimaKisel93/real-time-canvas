import { Module } from '@nestjs/common';
import { BoardsModule } from '../boards/boards.module.js';
import { QueueModule } from '../queue/queue.module.js';
import { SnapshotsService } from './snapshots.service.js';
import { SnapshotsController } from './snapshots.controller.js';
import { BoardStateController } from './state.controller.js';

@Module({
  imports: [QueueModule, BoardsModule],
  controllers: [SnapshotsController, BoardStateController],
  providers: [SnapshotsService],
  exports: [SnapshotsService],
})
export class SnapshotsModule {}

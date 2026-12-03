import { Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { CurrentUserId } from '../common/decorators/current-user-id.decorator.js';
import { SnapshotsService } from './snapshots.service.js';

@Controller('boards/:boardId/snapshots')
export class SnapshotsController {
  constructor(private readonly snapshotsService: SnapshotsService) {}

  @Get()
  findAll(@Param('boardId', ParseUUIDPipe) boardId: string) {
    return this.snapshotsService.getSnapshots(boardId);
  }

  @Get('latest')
  findLatest(@Param('boardId', ParseUUIDPipe) boardId: string) {
    return this.snapshotsService.getLatestSnapshot(boardId);
  }

  @Post()
  create(
    @Param('boardId', ParseUUIDPipe) boardId: string,
    @CurrentUserId() userId: string,
  ) {
    return this.snapshotsService.createSnapshot(boardId, userId);
  }
}

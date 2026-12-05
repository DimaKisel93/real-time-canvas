import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { CurrentUserId } from '../common/decorators/current-user-id.decorator.js';
import { SnapshotsService } from './snapshots.service.js';

@Controller('boards/:boardId')
export class BoardStateController {
  constructor(private readonly snapshotsService: SnapshotsService) {}

  @Get('state')
  getState(
    @Param('boardId', ParseUUIDPipe) boardId: string,
    @CurrentUserId() userId: string,
  ) {
    return this.snapshotsService.getRestoredState(boardId, userId);
  }
}

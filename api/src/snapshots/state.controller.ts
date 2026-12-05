import { Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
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

  @Post('undo')
  undo(
    @Param('boardId', ParseUUIDPipe) boardId: string,
    @CurrentUserId() userId: string,
  ) {
    return this.snapshotsService.undo(boardId, userId);
  }

  @Post('redo')
  redo(
    @Param('boardId', ParseUUIDPipe) boardId: string,
    @CurrentUserId() userId: string,
  ) {
    return this.snapshotsService.redo(boardId, userId);
  }
}

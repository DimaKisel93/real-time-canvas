import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { CurrentUserId } from '../common/decorators/current-user-id.decorator.js';
import type { EventsQueryDto } from './dto/events-query.dto.js';
import { EventsService } from './events.service.js';

@Controller('boards/:boardId/events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get()
  findAll(
    @Param('boardId', ParseUUIDPipe) boardId: string,
    @Query() query: EventsQueryDto,
    @CurrentUserId() userId: string,
  ) {
    return this.eventsService.findAll(boardId, userId, query);
  }

  @Get(':eventId')
  findOne(
    @Param('boardId', ParseUUIDPipe) boardId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @CurrentUserId() userId: string,
  ) {
    return this.eventsService.findOne(boardId, eventId, userId);
  }
}

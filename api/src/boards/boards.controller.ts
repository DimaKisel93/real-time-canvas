import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUserId } from '../common/decorators/current-user-id.decorator.js';
import { BoardsService } from './boards.service.js';
import { CreateBoardDto } from './dto/create-board.dto.js';
import { JoinBoardDto } from './dto/join-board.dto.js';
import { UpdateBoardDto } from './dto/update-board.dto.js';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto.js';
import { RegenerateInviteDto } from './dto/regenerate-invite.dto.js';
import { BoardsQueryDto } from './dto/boards-query.dto.js';

@Controller('boards')
export class BoardsController {
  constructor(private readonly boardsService: BoardsService) {}

  @Post()
  create(@CurrentUserId() userId: string, @Body() dto: CreateBoardDto) {
    return this.boardsService.create(userId, dto);
  }

  @Get()
  findAll(@CurrentUserId() userId: string, @Query() query: BoardsQueryDto) {
    return this.boardsService.findAllForUser(userId, query.page, query.limit);
  }

  @Post('join')
  join(@CurrentUserId() userId: string, @Body() dto: JoinBoardDto) {
    return this.boardsService.join(userId, dto);
  }

  @Post(':id/invite/regenerate')
  regenerateInviteCode(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUserId() currentUserId: string,
    @Body() dto: RegenerateInviteDto,
  ) {
    return this.boardsService.regenerateInviteCode(
      id,
      currentUserId,
      dto.inviteCode,
    );
  }

  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUserId() userId: string,
  ) {
    return this.boardsService.findOne(id, userId);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUserId() userId: string,
    @Body() dto: UpdateBoardDto,
  ) {
    return this.boardsService.update(id, userId, dto);
  }

  @Get(':id/members')
  members(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUserId() userId: string,
  ) {
    return this.boardsService.getMembers(id, userId);
  }

  @Patch(':id/members/:userId')
  updateMemberRole(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @CurrentUserId() currentUserId: string,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.boardsService.updateMemberRole(
      id,
      userId,
      currentUserId,
      dto.role,
    );
  }

  @Delete(':id/members/:userId')
  removeMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @CurrentUserId() currentUserId: string,
  ) {
    return this.boardsService.removeMember(id, userId, currentUserId);
  }

  @Delete(':id')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUserId() userId: string,
  ) {
    return this.boardsService.remove(id, userId);
  }
}

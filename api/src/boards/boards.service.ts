import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { BoardRole, Visibility } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from '../users/users.service.js';
import type { CreateBoardDto } from './dto/create-board.dto.js';
import type { JoinBoardDto } from './dto/join-board.dto.js';
import type { UpdateBoardDto } from './dto/update-board.dto.js';

const boardSelect = {
  id: true,
  title: true,
  inviteCode: true,
  visibility: true,
  createdById: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class BoardsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
  ) {}

  async create(userId: string, dto: CreateBoardDto) {
    await this.usersService.assertExists(userId);

    return this.prisma.board.create({
      data: {
        title: dto.title,
        visibility: dto.visibility ?? Visibility.PUBLIC,
        createdById: userId,
        members: {
          create: {
            userId,
            role: BoardRole.OWNER,
          },
        },
      },
      select: boardSelect,
    });
  }

  async findAllForUser(userId: string, page?: number, limit?: number) {
    await this.usersService.assertExists(userId);

    const skip = page && limit ? (page - 1) * limit : undefined;

    const wherePrivate = {
      members: { some: { userId } },
      visibility: Visibility.PRIVATE,
    };
    const wherePublic = {
      visibility: Visibility.PUBLIC,
    };

    const [boards, total] = await Promise.all([
      this.prisma.board.findMany({
        where: {
          OR: [wherePrivate, wherePublic],
        },
        select: boardSelect,
        orderBy: { updatedAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.board.count({
        where: {
          OR: [wherePrivate, wherePublic],
        },
      }),
    ]);

    return { boards, total };
  }

  async findOne(boardId: string, userId: string) {
    await this.assertMember(boardId, userId);

    const board = await this.prisma.board.findUnique({
      where: { id: boardId },
      select: {
        ...boardSelect,
        members: {
          select: {
            id: true,
            userId: true,
            role: true,
            createdAt: true,
            user: {
              select: {
                id: true,
                email: true,
                displayName: true,
              },
            },
          },
        },
        elements: {
          where: { deletedAt: null },
          orderBy: [{ zIndex: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
        },
      },
    });

    if (!board) {
      throw new NotFoundException('Board not found');
    }

    return board;
  }

  async getMembers(boardId: string, userId: string) {
    await this.assertMember(boardId, userId);

    const members = await this.prisma.boardMember.findMany({
      where: { boardId },
      select: {
        id: true,
        userId: true,
        role: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            email: true,
            displayName: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return members;
  }

  async updateMemberRole(
    boardId: string,
    targetUserId: string,
    userId: string,
    newRole: BoardRole,
  ) {
    await this.assertMember(boardId, userId, [BoardRole.OWNER]);

    const target = await this.prisma.boardMember.findUnique({
      where: { boardId_userId: { boardId, userId: targetUserId } },
      select: { id: true },
    });

    if (!target) {
      throw new NotFoundException('Target user not a member of board');
    }

    await this.prisma.boardMember.update({
      where: { boardId_userId: { boardId, userId: targetUserId } },
      data: { role: newRole },
    });

    return { success: true };
  }

  async removeMember(boardId: string, targetUserId: string, userId: string) {
    await this.assertMember(boardId, userId, [BoardRole.OWNER]);

    if (targetUserId === userId) {
      throw new ForbiddenException('Cannot remove yourself');
    }

    const target = await this.prisma.boardMember.findUnique({
      where: { boardId_userId: { boardId, userId: targetUserId } },
      select: { id: true, role: true },
    });

    if (!target) {
      throw new NotFoundException('Target user not a member of board');
    }

    if (target.role === BoardRole.OWNER) {
      const owners = await this.prisma.boardMember.count({
        where: { boardId, role: BoardRole.OWNER },
      });
      if (owners <= 1) {
        throw new ForbiddenException('Cannot remove the last owner');
      }
    }

    await this.prisma.boardMember.delete({
      where: { boardId_userId: { boardId, userId: targetUserId } },
    });

    return { success: true };
  }

  async regenerateInviteCode(
    boardId: string,
    userId: string,
    newInviteCode?: string,
  ) {
    await this.assertMember(boardId, userId, [BoardRole.OWNER]);

    const board = await this.prisma.board.findUnique({
      where: { id: boardId },
      select: boardSelect,
    });

    if (!board) {
      throw new NotFoundException('Board not found');
    }

    if (newInviteCode && newInviteCode !== board.inviteCode) {
      const updated = await this.prisma.board.update({
        where: { id: boardId },
        data: { inviteCode: newInviteCode },
        select: boardSelect,
      });
      return updated;
    }

    const newCode = randomUUID();

    await this.prisma.board.update({
      where: { id: boardId },
      data: { inviteCode: newCode },
      select: boardSelect,
    });

    return board;
  }

  async update(boardId: string, userId: string, dto: UpdateBoardDto) {
    await this.assertMember(boardId, userId, [
      BoardRole.OWNER,
      BoardRole.EDITOR,
    ]);

    try {
      return await this.prisma.board.update({
        where: { id: boardId },
        data: {
          ...(dto.title !== undefined ? { title: dto.title } : {}),
          ...(dto.visibility !== undefined
            ? { visibility: dto.visibility }
            : {}),
        },
        select: boardSelect,
      });
    } catch {
      throw new NotFoundException('Board not found');
    }
  }

  async remove(boardId: string, userId: string) {
    await this.assertMember(boardId, userId, [BoardRole.OWNER]);

    try {
      await this.prisma.board.delete({ where: { id: boardId } });
    } catch {
      throw new NotFoundException('Board not found');
    }

    return { deleted: true };
  }

  async join(userId: string, dto: JoinBoardDto) {
    await this.usersService.assertExists(userId);

    const board = await this.prisma.board.findUnique({
      where: { inviteCode: dto.inviteCode },
      select: boardSelect,
    });

    if (!board) {
      throw new NotFoundException('Invalid invite code');
    }

    await this.prisma.boardMember.upsert({
      where: {
        boardId_userId: {
          boardId: board.id,
          userId,
        },
      },
      create: {
        boardId: board.id,
        userId,
        role: BoardRole.EDITOR,
      },
      update: {},
    });

    return board;
  }

  async assertMember(
    boardId: string,
    userId: string,
    roles?: BoardRole[],
  ): Promise<BoardRole> {
    const membership = await this.prisma.boardMember.findUnique({
      where: {
        boardId_userId: { boardId, userId },
      },
      select: { role: true },
    });

    if (!membership) {
      const boardExists = await this.prisma.board.count({
        where: { id: boardId },
      });
      if (!boardExists) {
        throw new NotFoundException('Board not found');
      }
      throw new ForbiddenException('Not a board member');
    }

    if (roles && !roles.includes(membership.role)) {
      throw new ForbiddenException('Insufficient board role');
    }

    return membership.role;
  }
}

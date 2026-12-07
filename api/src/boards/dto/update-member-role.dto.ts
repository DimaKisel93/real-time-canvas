import { IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { BoardRole } from '../../generated/prisma/client.js';

export class UpdateMemberRoleDto {
  @ApiProperty({
    enum: BoardRole,
    description: 'New board member role',
    example: BoardRole.EDITOR,
  })
  @IsEnum(BoardRole)
  role!: BoardRole;
}

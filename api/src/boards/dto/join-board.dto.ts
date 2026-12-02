import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class JoinBoardDto {
  @ApiProperty({ description: 'Invite code', example: 'abc123' })
  @IsUUID()
  inviteCode!: string;
}

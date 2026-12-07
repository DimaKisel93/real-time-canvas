import { IsOptional, IsUUID } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class RegenerateInviteDto {
  @ApiPropertyOptional({
    description: 'New invite code (generates a new one if omitted)',
  })
  @IsOptional()
  @IsUUID()
  inviteCode?: string;
}

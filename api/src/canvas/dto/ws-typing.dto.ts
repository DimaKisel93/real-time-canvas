import { IsOptional, IsString, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class WsTypingDto {
  @ApiProperty({ description: 'Board ID', example: 'b1' })
  @IsUUID()
  boardId!: string;

  @ApiPropertyOptional({
    description: 'Element ID (e.g., comment being edited)',
    example: 'e1',
  })
  @IsOptional()
  @IsUUID()
  elementId?: string;

  @ApiProperty({ description: 'User ID', example: 'u1' })
  @IsUUID()
  userId!: string;

  @ApiProperty({ description: 'User display name', example: 'John Doe' })
  @IsString()
  displayName!: string;
}

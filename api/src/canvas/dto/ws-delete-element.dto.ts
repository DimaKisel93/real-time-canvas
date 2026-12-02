import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class WsDeleteElementDto {
  @ApiProperty({ description: 'Board ID', example: 'b1' })
  @IsUUID()
  boardId!: string;

  @ApiProperty({ description: 'Element ID', example: 'e1' })
  @IsUUID()
  elementId!: string;
}

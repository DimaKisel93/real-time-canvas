import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class BoardRoomDto {
  @ApiProperty({ description: 'Board ID', example: 'b1' })
  @IsUUID()
  boardId!: string;
}

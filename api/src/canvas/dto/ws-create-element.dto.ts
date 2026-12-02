import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { CreateElementDto } from '../../elements/dto/create-element.dto.js';

export class WsCreateElementDto extends CreateElementDto {
  @ApiProperty({ description: 'Board ID', example: 'b1' })
  @IsUUID()
  boardId!: string;
}

import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { UpdateElementDto } from '../../elements/dto/update-element.dto.js';

export class WsUpdateElementDto extends UpdateElementDto {
  @ApiProperty({ description: 'Board ID', example: 'b1' })
  @IsUUID()
  boardId!: string;

  @ApiProperty({ description: 'Element ID', example: 'e1' })
  @IsUUID()
  elementId!: string;
}

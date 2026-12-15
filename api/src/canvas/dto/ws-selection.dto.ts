import { IsArray, IsString, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class WsSelectionDto {
  @ApiProperty({ description: 'Board ID', example: 'b1' })
  @IsUUID()
  boardId!: string;

  @ApiProperty({ description: 'Selected element IDs', example: ['e1', 'e2'] })
  @IsArray()
  @IsUUID('4', { each: true })
  elementIds!: string[];

  @ApiProperty({ description: 'User ID', example: 'u1' })
  @IsUUID()
  userId!: string;

  @ApiProperty({ description: 'User display name', example: 'John Doe' })
  @IsString()
  displayName!: string;
}

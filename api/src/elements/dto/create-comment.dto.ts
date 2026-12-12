import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateCommentDto {
  @ApiProperty({ description: 'Comment text', maxLength: 4000 })
  @IsString()
  @MaxLength(4000)
  text!: string;

  @ApiPropertyOptional({
    description: 'Parent comment id for replies',
  })
  @IsOptional()
  @IsUUID()
  parentId?: string;

  @ApiPropertyOptional({ description: 'X coordinate', example: 100 })
  @IsOptional()
  x?: number;

  @ApiPropertyOptional({ description: 'Y coordinate', example: 100 })
  @IsOptional()
  y?: number;

  @ApiPropertyOptional({
    enum: ['open', 'resolved'],
    description: 'Comment status',
    example: 'open',
  })
  @IsOptional()
  @IsString()
  status?: 'open' | 'resolved' = 'open';

  @ApiPropertyOptional({
    description:
      'Z-index (layer order; lower renders below higher ones). Defaults to the topmost layer (current max + 1).',
    example: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  zIndex?: number;
}

import {
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

/**
 * DTO for rebasing (merging) client-side changes onto the latest server state.
 * All fields are optional — only fields the client touched are sent.
 * Server merges them on top of the current element state.
 */
export class RebaseElementDto {
  @ApiPropertyOptional({ description: 'X coordinate', example: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  x?: number;

  @ApiPropertyOptional({ description: 'Y coordinate', example: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  y?: number;

  @ApiPropertyOptional({ description: 'Width', example: 50, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  width?: number;

  @ApiPropertyOptional({ description: 'Height', example: 50, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  height?: number;

  @ApiPropertyOptional({ description: 'Rotation degrees', example: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  rotation?: number;

  @ApiPropertyOptional({
    description:
      'Z-index (layer order; lower renders below higher ones, negatives allowed)',
    example: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  zIndex?: number;

  @ApiPropertyOptional({
    description: 'Color (hex)',
    maxLength: 32,
    example: '#ff0000',
  })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  color?: string;

  @ApiPropertyOptional({
    description: 'Text content',
    maxLength: 4000,
    example: 'Hello',
  })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  text?: string;

  @ApiPropertyOptional({
    description: 'Custom data',
    type: Object,
    example: { key: 'value' },
  })
  @IsOptional()
  @IsObject()
  data?: Record<string, unknown>;
}

import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ElementType } from '../../generated/prisma/client.js';

export class CreateElementDto {
  @ApiProperty({
    enum: Object.values(ElementType),
    description: 'Element type',
    example: ElementType.STICKER,
  })
  @IsEnum(ElementType)
  type!: ElementType;

  @ApiProperty({ description: 'X coordinate', example: 100 })
  @Type(() => Number)
  @IsNumber()
  x!: number;

  @ApiProperty({ description: 'Y coordinate', example: 100 })
  @Type(() => Number)
  @IsNumber()
  y!: number;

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
      'Z-index (layer order; lower renders below higher ones). Defaults to the topmost layer (current max + 1).',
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

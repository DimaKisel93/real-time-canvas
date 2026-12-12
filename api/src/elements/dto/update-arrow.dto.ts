import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateArrowDto {
  @ApiProperty({ description: 'Version', example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number;

  @ApiPropertyOptional({ description: 'Source element ID to connect from' })
  @IsOptional()
  @IsUUID()
  fromElementId?: string;

  @ApiPropertyOptional({ description: 'Target element ID to connect to' })
  @IsOptional()
  @IsUUID()
  toElementId?: string;

  @ApiPropertyOptional({ description: 'Start X coordinate' })
  @Type(() => Number)
  @IsOptional()
  @IsNumber()
  x1?: number;

  @ApiPropertyOptional({ description: 'Start Y coordinate' })
  @Type(() => Number)
  @IsOptional()
  @IsNumber()
  y1?: number;

  @ApiPropertyOptional({ description: 'End X coordinate' })
  @Type(() => Number)
  @IsOptional()
  @IsNumber()
  x2?: number;

  @ApiPropertyOptional({ description: 'End Y coordinate' })
  @Type(() => Number)
  @IsOptional()
  @IsNumber()
  y2?: number;

  @ApiPropertyOptional({ description: 'Arrow color (hex)', maxLength: 32 })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  color?: string;

  @ApiPropertyOptional({
    enum: ['solid', 'dashed', 'dotted'],
    description: 'Line style',
  })
  @IsOptional()
  @IsIn(['solid', 'dashed', 'dotted'])
  lineStyle?: 'solid' | 'dashed' | 'dotted';

  @ApiPropertyOptional({
    description:
      'Z-index (layer order; lower renders below higher ones, negatives allowed)',
    example: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  zIndex?: number;
}

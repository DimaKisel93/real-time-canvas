import { IsNumber, IsString, IsUUID, Max, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class WsCursorMoveDto {
  @ApiProperty({ description: 'Board ID', example: 'b1' })
  @IsUUID()
  boardId!: string;

  @ApiProperty({ description: 'X coordinate', example: 100.5 })
  @IsNumber()
  @Min(0)
  @Max(100000)
  x!: number;

  @ApiProperty({ description: 'Y coordinate', example: 200.3 })
  @IsNumber()
  @Min(0)
  @Max(100000)
  y!: number;

  @ApiProperty({ description: 'User display name', example: 'John Doe' })
  @IsString()
  displayName!: string;

  @ApiProperty({ description: 'User email', example: 'john@example.com' })
  @IsString()
  email!: string;

  @ApiProperty({ description: 'User ID', example: 'u1' })
  @IsUUID()
  userId!: string;
}

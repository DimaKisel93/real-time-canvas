import { IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateBoardDto {
  @ApiProperty({
    minLength: 1,
    maxLength: 120,
    description: 'Board title',
    example: 'My Board',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  title!: string;
}

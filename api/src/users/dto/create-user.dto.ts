import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateUserDto {
  @ApiProperty({
    format: 'email',
    description: 'Email address',
    example: 'user@example.com',
  })
  @IsEmail()
  email!: string;

  @ApiProperty({
    minLength: 8,
    maxLength: 72,
    description: 'Password',
    type: String,
    format: 'password',
    example: 'password123',
  })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password!: string;

  @ApiProperty({
    minLength: 1,
    maxLength: 80,
    description: 'Display name',
    example: 'User',
    type: String,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  displayName!: string;
}

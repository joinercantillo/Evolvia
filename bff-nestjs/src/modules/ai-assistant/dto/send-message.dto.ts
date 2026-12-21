import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, MaxLength } from 'class-validator';

export class SendMessageDto {
  @ApiProperty({
    description: 'Texto libre del usuario con sus datos y objetivos.',
    example: 'Mido 170 cm, peso 68 kg, quiero correr un 10K y tengo dolor leve en la rodilla izquierda',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  mensaje!: string;
}

import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateConversationDto {
  @ApiPropertyOptional({
    description: 'Mensaje inicial opcional para iniciar la extraccion de datos.',
    example: 'Mido 170 cm, peso 68 kg, quiero correr un 10K y tengo dolor leve en la rodilla',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  mensaje?: string;
}

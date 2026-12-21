import { ApiProperty } from '@nestjs/swagger';
import { IsDefined } from 'class-validator';

export class EditProposalDto {
  @ApiProperty({
    description: 'Nuevo valor para el atributo de la propuesta.',
    example: 70,
  })
  @IsDefined()
  value!: unknown;
}

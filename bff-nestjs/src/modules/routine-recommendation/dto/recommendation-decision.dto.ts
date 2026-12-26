import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * HU-016 — Decisión sobre una recomendación (aceptar/rechazar).
 * La transición persistida la ejecuta el Core; NestJS solo reenvía la decisión.
 */
export class RecommendationDecisionDto {
  @IsString()
  @IsIn(['APROBADA', 'RECHAZADA'])
  decision!: 'APROBADA' | 'RECHAZADA';

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}

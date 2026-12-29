import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RoutineRecommendationService } from './routine-recommendation.service';
import { GenerateRecommendationDto } from './dto/generate-recommendation.dto';
import { RecommendationDecisionDto } from './dto/recommendation-decision.dto';
import {
  RecommendationDecisionResponseDto,
  RecommendationListResponseDto,
  RecommendationResponseDto,
  RecommendationSummaryDto,
} from './dto/recommendation-response.dto';
import { ErrorResponseDto } from '../auth/auth.dto';
import { randomUUID } from 'crypto';

/**
 * HU-016 — Recomendaciones de rutina con LLM y Structured Outputs.
 *
 * Endpoints bajo /api/v1 (prefijo global). Todos protegidos por JWT.
 * - El usuario autenticado es req.user.sub (NUNCA un id arbitrario del cliente).
 * - La generación: obtiene perfil/limitaciones/allowlist del Core, construye el
 *   contexto mínimo, invoca al LLM con Structured Outputs (JSON Schema), valida
 *   esquema + allowlist y remite la propuesta al Core para validación/persistencia.
 * - El Core es dueño de la validación definitiva y del estado de RECOMENDACION_IA.
 * - NestJS no persiste nada ni aprueba nada por su cuenta.
 */
@ApiTags('routine-recommendations')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard)
@Controller()
export class RoutineRecommendationController {
  constructor(private readonly service: RoutineRecommendationService) {}

  @Post('programs/recommendations/generate')
  @HttpCode(201)
  @ApiOperation({ summary: 'Solicitar generación de una recomendación de rutina con IA' })
  @ApiResponse({ status: 201, description: 'Propuesta generada (estado de validación del Core)', type: RecommendationResponseDto })
  @ApiResponse({ status: 400, description: 'Datos inválidos', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: ErrorResponseDto })
  @ApiResponse({ status: 403, description: 'Acceso denegado', type: ErrorResponseDto })
  @ApiResponse({ status: 422, description: 'Esquema LLM inválido o ejercicio no permitido', type: ErrorResponseDto })
  @ApiResponse({ status: 502, description: 'Proveedor LLM o Core no disponible', type: ErrorResponseDto })
  async generate(
    @Req() req: { user: { sub: string; role?: string } },
    @Body() dto: GenerateRecommendationDto,
  ) {
    const correlationId = randomUUID();
    return req.user.role
      ? this.service.generate(Number(req.user.sub), dto, correlationId, req.user.role)
      : this.service.generate(Number(req.user.sub), dto, correlationId);
  }

  @Get('recommendations')
  @ApiOperation({ summary: 'Listar recomendaciones del usuario autenticado' })
  @ApiResponse({ status: 200, description: 'Lista de recomendaciones', type: RecommendationListResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: ErrorResponseDto })
  async list(@Req() req: { user: { sub: string; role?: string } }) {
    return req.user.role
      ? this.service.list(Number(req.user.sub), randomUUID(), req.user.role)
      : this.service.list(Number(req.user.sub), randomUUID());
  }

  @Get('recommendations/:id')
  @ApiOperation({ summary: 'Consultar una recomendación (propiedad del usuario autenticado)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Recomendación', type: RecommendationSummaryDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: ErrorResponseDto })
  @ApiResponse({ status: 404, description: 'No encontrada', type: ErrorResponseDto })
  async get(@Req() req: { user: { sub: string; role?: string } }, @Param('id', ParseIntPipe) id: number) {
    return req.user.role
      ? this.service.get(Number(req.user.sub), id, randomUUID(), req.user.role)
      : this.service.get(Number(req.user.sub), id, randomUUID());
  }

  @Patch('recommendations/:id/decision')
  @HttpCode(200)
  @ApiOperation({ summary: 'Aceptar (APROBADA) o rechazar (RECHAZADA) una recomendación' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Decisión aplicada por el Core', type: RecommendationDecisionResponseDto })
  @ApiResponse({ status: 400, description: 'Decisión inválida o transición no permitida', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: ErrorResponseDto })
  @ApiResponse({ status: 403, description: 'Aprobación requiere entrenador (limitación activa)', type: ErrorResponseDto })
  @ApiResponse({ status: 404, description: 'No encontrada', type: ErrorResponseDto })
  async decide(
    @Req() req: { user: { sub: string; role?: string } },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RecommendationDecisionDto,
  ) {
    return req.user.role
      ? this.service.decide(Number(req.user.sub), id, dto, randomUUID(), req.user.role)
      : this.service.decide(Number(req.user.sub), id, dto, randomUUID());
  }
}

import {
  Body,
  Controller,
  Post,
  Get,
  Param,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
  Header,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags, ApiParam, ApiBody } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { EmergencyService } from './emergency.service';
import { EmergencyOrchestrator } from './emergency.orchestrator';
import {
  EmergencyCreateDto,
  EmergencyEventResponseDto,
  EmergencyDeliveryUpdateDto,
  EmergencyAcknowledgeDto,
  EmergencyResolveDto,
  EmergencyProtocolDto,
  EmergencyReportResponseDto,
  EmergencyErrorDto,
} from './dto/emergency.dto';
import {
  EmergencyNotAuthorizedException,
  EmergencyNotFoundException,
  EmergencyCoreUnavailableException,
  EmergencyIntegrationNotAvailableException,
} from './exceptions/emergency.exceptions';

interface AuthenticatedRequest {
  user: {
    sub: string;
    role: string;
  };
}

/**
 * Controlador HU-020 — Reportes de dolor y emergencia.
 *
 * Endpoints bajo /api/v1/emergency.
 * Todos protegidos por JWT. El usuario autenticado es el atleta.
 * El servidor determina el entrenador destinatario autorizado; el cliente nunca lo elige.
 *
 * Integración con Core: todas las escrituras de persistencia van a Spring Boot
 * mediante EmergencyService (adaptador HTTP con X-Internal-API-Key).
 * NestJS no accede directamente a PostgreSQL.
 *
 * Diseñado desacoplado: si Core no está disponible, los endpoints informan
 * explícitamente sin devolver éxitos ficticios.
 */
@ApiTags('emergency')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('emergency')
export class EmergencyController {
  constructor(
    private readonly emergency: EmergencyService,
    private readonly orchestrator: EmergencyOrchestrator,
  ) {}

  @Post('report')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Reportar dolor o emergencia durante una sesión',
    description:
      'Registra un evento de emergencia. Pausa la sesión (delegado a HU-012 cuando exista). ' +
      'Excluye completamente el LLM. Notifica al entrenador autorizado vía WebSocket.',
  })
  @ApiResponse({ status: 201, description: 'Evento de emergencia registrado', type: EmergencyEventResponseDto })
  @ApiResponse({ status: 400, description: 'Datos inválidos', type: EmergencyErrorDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: EmergencyErrorDto })
  @ApiResponse({ status: 502, description: 'Core no disponible', type: EmergencyErrorDto })
  @ApiResponse({ status: 503, description: 'Integración no disponible', type: EmergencyErrorDto })
  async reportEmergency(
    @Req() req: AuthenticatedRequest,
    @Body() dto: EmergencyCreateDto,
  ): Promise<EmergencyReportResponseDto> {
    return this.orchestrator.handleEmergencyReport(
      req.user.sub,
      dto.type,
      dto.sessionId ?? undefined,
      dto.idempotencyKey,
    );
  }

  @Get('event/:eventId')
  @ApiOperation({ summary: 'Consultar el estado de un evento de emergencia' })
  @ApiParam({ name: 'eventId', type: Number })
  @ApiResponse({ status: 200, description: 'Estado del evento', type: EmergencyEventResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: EmergencyErrorDto })
  @ApiResponse({ status: 403, description: 'No autorizado', type: EmergencyErrorDto })
  @ApiResponse({ status: 404, description: 'Evento no encontrado', type: EmergencyErrorDto })
  async getEmergencyEvent(
    @Req() req: AuthenticatedRequest,
    @Param('eventId') eventId: string,
  ): Promise<EmergencyEventResponseDto> {
    return this.emergency.getEmergencyEvent(
      Number(eventId),
      req.user.sub,
      req.user.role,
    );
  }

  @Post('delivery')
  @Roles('ENTRENADOR', 'ADMIN')
  @UseGuards(RolesGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Actualizar el estado de entrega de una alerta de emergencia' })
  @ApiBody({ type: EmergencyDeliveryUpdateDto })
  @ApiResponse({ status: 200, description: 'Estado actualizado', type: EmergencyEventResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: EmergencyErrorDto })
  @ApiResponse({ status: 403, description: 'Rol no autorizado', type: EmergencyErrorDto })
  @ApiResponse({ status: 404, description: 'Evento no encontrado', type: EmergencyErrorDto })
  async updateDeliveryStatus(@Body() dto: EmergencyDeliveryUpdateDto, @Req() req: AuthenticatedRequest) {
    return this.emergency.updateDeliveryStatus(dto, req.user.sub);
  }

  @Post('acknowledge')
  @Roles('ENTRENADOR', 'ADMIN')
  @UseGuards(RolesGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reconocer recepción de alerta de emergencia (entrenador destinatario)' })
  @ApiBody({ type: EmergencyAcknowledgeDto })
  @ApiResponse({ status: 200, description: 'Reconocimiento registrado', type: EmergencyEventResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: EmergencyErrorDto })
  @ApiResponse({ status: 403, description: 'No autorizado', type: EmergencyErrorDto })
  @ApiResponse({ status: 404, description: 'Evento no encontrado', type: EmergencyErrorDto })
  async acknowledgeEmergency(@Body() dto: EmergencyAcknowledgeDto, @Req() req: AuthenticatedRequest) {
    return this.emergency.acknowledgeEmergency(dto.eventId, req.user.sub);
  }

  @Post('resolve')
  @Roles('ENTRENADOR', 'ADMIN')
  @UseGuards(RolesGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Resolver un evento de emergencia (entrenador destinatario o admin)' })
  @ApiBody({ type: EmergencyResolveDto })
  @ApiResponse({ status: 200, description: 'Evento resuelto', type: EmergencyEventResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: EmergencyErrorDto })
  @ApiResponse({ status: 403, description: 'No autorizado', type: EmergencyErrorDto })
  @ApiResponse({ status: 404, description: 'Evento no encontrado', type: EmergencyErrorDto })
  async resolveEmergency(@Body() dto: EmergencyResolveDto, @Req() req: AuthenticatedRequest) {
    return this.emergency.resolveEmergency(dto.eventId, req.user.sub, dto.resolution);
  }

  @Get('protocol')
  @ApiOperation({ summary: 'Obtener el protocolo estático de seguridad para emergencias' })
  @ApiResponse({ status: 200, description: 'Protocolo estático', type: EmergencyProtocolDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: EmergencyErrorDto })
  async getStaticProtocol(): Promise<EmergencyProtocolDto> {
    return this.emergency.getStaticProtocol();
  }
}

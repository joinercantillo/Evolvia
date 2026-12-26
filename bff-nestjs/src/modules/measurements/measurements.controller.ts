import { Body, Controller, Get, Param, ParseIntPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ErrorResponseDto } from '../auth/auth.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import {
  CreateMeasurementDto,
  LatestMeasurementResponseDto,
  ListMeasurementsQueryDto,
  ListProgressQueryDto,
  MeasurementListResponseDto,
  MeasurementResponseDto,
  ProgressRecordListResponseDto,
} from './measurements.dto';
import { ActorContext, MeasurementsService } from './measurements.service';

interface AuthenticatedRequest {
  user: {
    sub: string;
    role: string;
  };
  correlationId?: string;
}

function toActor(req: AuthenticatedRequest): ActorContext {
  return {
    userId: String(req.user.sub),
    role: req.user.role,
    correlationId: req.correlationId,
  };
}

@ApiTags('measurements')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('measurements')
export class MeasurementsController {
  constructor(private readonly service: MeasurementsService) {}

  @Post()
  @Roles('ATLETA', 'ADMIN')
  @ApiOperation({ summary: 'Registrar nueva medición antropométrica (sin sobrescribir historial)' })
  @ApiResponse({ status: 201, description: 'Medición registrada', type: MeasurementResponseDto })
  @ApiResponse({ status: 400, description: 'Datos inválidos', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: ErrorResponseDto })
  @ApiResponse({ status: 403, description: 'Acceso denegado', type: ErrorResponseDto })
  @ApiResponse({ status: 502, description: 'Servicio de mediciones no disponible', type: ErrorResponseDto })
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateMeasurementDto) {
    return this.service.createMeasurement(toActor(req), String(req.user.sub), dto);
  }

  @Get()
  @Roles('ATLETA', 'ENTRENADOR', 'ADMIN')
  @ApiOperation({ summary: 'Consultar historial cronológico de mediciones propias con filtro opcional de fechas' })
  @ApiResponse({ status: 200, description: 'Historial de mediciones', type: MeasurementListResponseDto })
  @ApiResponse({ status: 400, description: 'Rango de fechas inválido', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: ErrorResponseDto })
  @ApiResponse({ status: 502, description: 'Servicio de mediciones no disponible', type: ErrorResponseDto })
  list(@Req() req: AuthenticatedRequest, @Query() query: ListMeasurementsQueryDto) {
    return this.service.listMeasurements(toActor(req), String(req.user.sub), query);
  }

  @Get('latest')
  @Roles('ATLETA', 'ENTRENADOR', 'ADMIN')
  @ApiOperation({ summary: 'Consultar la medición antropométrica más reciente del usuario autenticado' })
  @ApiResponse({ status: 200, description: 'Última medición (o null si aún no existen)', type: LatestMeasurementResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: ErrorResponseDto })
  @ApiResponse({ status: 502, description: 'Servicio de mediciones no disponible', type: ErrorResponseDto })
  latest(@Req() req: AuthenticatedRequest) {
    return this.service.getLatestMeasurement(toActor(req), String(req.user.sub));
  }

  @Get('progress')
  @Roles('ATLETA', 'ENTRENADOR', 'ADMIN')
  @ApiOperation({ summary: 'Consultar serie histórica de indicadores en registro_progreso' })
  @ApiResponse({ status: 200, description: 'Serie de progreso corporal', type: ProgressRecordListResponseDto })
  @ApiResponse({ status: 400, description: 'Filtros inválidos', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: ErrorResponseDto })
  @ApiResponse({ status: 502, description: 'Servicio de mediciones no disponible', type: ErrorResponseDto })
  progress(@Req() req: AuthenticatedRequest, @Query() query: ListProgressQueryDto) {
    return this.service.listProgress(toActor(req), String(req.user.sub), query);
  }
}

@ApiTags('measurements')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('users/:userId/measurements')
export class UserMeasurementsController {
  constructor(private readonly service: MeasurementsService) {}

  @Get()
  @Roles('ATLETA', 'ENTRENADOR', 'ADMIN')
  @ApiOperation({ summary: 'Consultar historial de mediciones de un usuario específico (403 si un ATLETA consulta otro)' })
  @ApiResponse({ status: 200, description: 'Historial de mediciones', type: MeasurementListResponseDto })
  @ApiResponse({ status: 403, description: 'Acceso denegado', type: ErrorResponseDto })
  @ApiResponse({ status: 404, description: 'Usuario no encontrado', type: ErrorResponseDto })
  listByUser(
    @Req() req: AuthenticatedRequest,
    @Param('userId', ParseIntPipe) userId: number,
    @Query() query: ListMeasurementsQueryDto,
  ) {
    return this.service.listMeasurements(toActor(req), String(userId), query);
  }

  @Get('latest')
  @Roles('ATLETA', 'ENTRENADOR', 'ADMIN')
  @ApiOperation({ summary: 'Consultar última medición de un usuario específico' })
  @ApiResponse({ status: 200, description: 'Última medición', type: LatestMeasurementResponseDto })
  @ApiResponse({ status: 403, description: 'Acceso denegado', type: ErrorResponseDto })
  @ApiResponse({ status: 404, description: 'Usuario no encontrado', type: ErrorResponseDto })
  latestByUser(@Req() req: AuthenticatedRequest, @Param('userId', ParseIntPipe) userId: number) {
    return this.service.getLatestMeasurement(toActor(req), String(userId));
  }

  @Get('progress')
  @Roles('ATLETA', 'ENTRENADOR', 'ADMIN')
  @ApiOperation({ summary: 'Consultar registros de progreso de un usuario específico' })
  @ApiResponse({ status: 200, description: 'Serie de progreso', type: ProgressRecordListResponseDto })
  @ApiResponse({ status: 403, description: 'Acceso denegado', type: ErrorResponseDto })
  @ApiResponse({ status: 404, description: 'Usuario no encontrado', type: ErrorResponseDto })
  progressByUser(
    @Req() req: AuthenticatedRequest,
    @Param('userId', ParseIntPipe) userId: number,
    @Query() query: ListProgressQueryDto,
  ) {
    return this.service.listProgress(toActor(req), String(userId), query);
  }
}

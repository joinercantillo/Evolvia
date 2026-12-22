import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ErrorResponseDto } from '../auth/auth.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import {
  ContraindicationListResponseDto,
  ContraindicationResponseDto,
  CreateContraindicationDto,
  CreateLimitationDto,
  LimitationListResponseDto,
  LimitationMutationResponseDto,
  ListContraindicationsQueryDto,
  ListLimitationsQueryDto,
  SafeExercisesResponseDto,
  UpdateLimitationDto,
} from './limitations.dto';
import { ActorContext, LimitationsService } from './limitations.service';

interface AuthenticatedRequest {
  user: {
    sub: string;
    role: string;
  };
}

function toActor(req: AuthenticatedRequest): ActorContext {
  return { userId: String(req.user.sub), role: req.user.role };
}

@ApiTags('limitations')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('limitations')
export class LimitationsController {
  constructor(private readonly service: LimitationsService) {}

  @Post()
  @Roles('ATLETA', 'ADMIN')
  @ApiOperation({ summary: 'Registrar limitación física o lesión autodeclarada' })
  @ApiResponse({ status: 201, description: 'Limitación registrada', type: LimitationMutationResponseDto })
  @ApiResponse({ status: 400, description: 'Datos inválidos', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: ErrorResponseDto })
  @ApiResponse({ status: 403, description: 'Acceso denegado', type: ErrorResponseDto })
  @ApiResponse({ status: 502, description: 'Servicio de limitaciones no disponible', type: ErrorResponseDto })
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateLimitationDto) {
    return this.service.createLimitation(toActor(req), dto);
  }

  @Get()
  @Roles('ATLETA', 'ENTRENADOR', 'ADMIN')
  @ApiOperation({ summary: 'Consultar limitaciones físicas del usuario autenticado' })
  @ApiResponse({ status: 200, description: 'Listado de limitaciones', type: LimitationListResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: ErrorResponseDto })
  @ApiResponse({ status: 502, description: 'Servicio de limitaciones no disponible', type: ErrorResponseDto })
  list(@Req() req: AuthenticatedRequest, @Query() query: ListLimitationsQueryDto) {
    return this.service.listLimitations(toActor(req), query.status);
  }

  @Get('safe-exercises')
  @Roles('ATLETA', 'ENTRENADOR', 'ADMIN')
  @ApiOperation({ summary: 'Obtener allowlist determinista de ejercicios seguros y motivos de bloqueo' })
  @ApiResponse({ status: 200, description: 'Allowlist calculada por el Core', type: SafeExercisesResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: ErrorResponseDto })
  @ApiResponse({ status: 502, description: 'Servicio de limitaciones no disponible', type: ErrorResponseDto })
  safeExercises(@Req() req: AuthenticatedRequest) {
    return this.service.getSafeExercises(toActor(req));
  }

  @Patch(':id')
  @Roles('ATLETA', 'ADMIN')
  @ApiOperation({ summary: 'Actualizar limitación física o su vigencia (ACTIVA/RESUELTA)' })
  @ApiResponse({ status: 200, description: 'Limitación actualizada', type: LimitationMutationResponseDto })
  @ApiResponse({ status: 400, description: 'Datos inválidos', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: ErrorResponseDto })
  @ApiResponse({ status: 403, description: 'Acceso denegado', type: ErrorResponseDto })
  @ApiResponse({ status: 404, description: 'Limitación no encontrada', type: ErrorResponseDto })
  @ApiResponse({ status: 502, description: 'Servicio de limitaciones no disponible', type: ErrorResponseDto })
  update(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateLimitationDto,
  ) {
    return this.service.updateLimitation(toActor(req), id, dto);
  }
}

@ApiTags('contraindications')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('contraindications')
export class ContraindicationsController {
  constructor(private readonly service: LimitationsService) {}

  @Post()
  @Roles('ENTRENADOR', 'ADMIN')
  @ApiOperation({ summary: 'Registrar regla de contraindicación entre ejercicio y limitación' })
  @ApiResponse({ status: 201, description: 'Contraindicación registrada', type: ContraindicationResponseDto })
  @ApiResponse({ status: 400, description: 'Datos inválidos', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: ErrorResponseDto })
  @ApiResponse({ status: 403, description: 'Acceso denegado', type: ErrorResponseDto })
  @ApiResponse({ status: 404, description: 'Ejercicio o limitación no encontrados', type: ErrorResponseDto })
  @ApiResponse({ status: 409, description: 'Contraindicación duplicada', type: ErrorResponseDto })
  @ApiResponse({ status: 502, description: 'Servicio de limitaciones no disponible', type: ErrorResponseDto })
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateContraindicationDto) {
    return this.service.createContraindication(toActor(req), dto);
  }

  @Get()
  @Roles('ENTRENADOR', 'ADMIN')
  @ApiOperation({ summary: 'Consultar reglas de contraindicación registradas' })
  @ApiResponse({ status: 200, description: 'Listado de contraindicaciones', type: ContraindicationListResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: ErrorResponseDto })
  @ApiResponse({ status: 403, description: 'Acceso denegado', type: ErrorResponseDto })
  @ApiResponse({ status: 502, description: 'Servicio de limitaciones no disponible', type: ErrorResponseDto })
  list(@Req() req: AuthenticatedRequest, @Query() query: ListContraindicationsQueryDto) {
    return this.service.listContraindications(toActor(req), query);
  }
}

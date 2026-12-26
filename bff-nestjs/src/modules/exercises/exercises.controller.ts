import {
  BadRequestException,
  Controller,
  Get,
  Param,
  ParseIntPipe,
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
  ExerciseCatalogPageResponseDto,
  ExerciseDetailResponseDto,
  ListExercisesQueryDto,
} from './exercises.dto';
import { ExerciseActorContext, ExercisesService } from './exercises.service';

interface AuthenticatedRequest {
  user: {
    sub: string;
    role: string;
  };
}

function toActor(req: AuthenticatedRequest): ExerciseActorContext {
  return { userId: String(req.user.sub), role: req.user.role };
}

@ApiTags('exercises')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('exercises')
export class ExercisesController {
  constructor(private readonly service: ExercisesService) {}

  @Get()
  @Roles('ATLETA', 'ENTRENADOR', 'ADMIN')
  @ApiOperation({
    summary: 'Consultar catálogo paginado de ejercicios con elegibilidad y contraindicaciones evaluadas por Core',
  })
  @ApiResponse({ status: 200, description: 'Catálogo paginado de ejercicios', type: ExerciseCatalogPageResponseDto })
  @ApiResponse({ status: 400, description: 'Parámetros de consulta inválidos', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: ErrorResponseDto })
  @ApiResponse({ status: 403, description: 'Acceso denegado', type: ErrorResponseDto })
  @ApiResponse({ status: 502, description: 'Servicio de catálogo no disponible', type: ErrorResponseDto })
  list(@Req() req: AuthenticatedRequest, @Query() query: ListExercisesQueryDto) {
    return this.service.listExercises(toActor(req), query);
  }

  @Get(':id')
  @Roles('ATLETA', 'ENTRENADOR', 'ADMIN')
  @ApiOperation({
    summary: 'Consultar ficha técnica de un ejercicio, contraindicaciones y alternativas seguras por entorno',
  })
  @ApiResponse({ status: 200, description: 'Ficha técnica del ejercicio', type: ExerciseDetailResponseDto })
  @ApiResponse({ status: 400, description: 'ID inválido', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: ErrorResponseDto })
  @ApiResponse({ status: 404, description: 'Ejercicio no encontrado', type: ErrorResponseDto })
  @ApiResponse({ status: 502, description: 'Servicio de catálogo no disponible', type: ErrorResponseDto })
  detail(@Req() req: AuthenticatedRequest, @Param('id', ParseIntPipe) id: number) {
    if (id <= 0) {
      throw new BadRequestException('El identificador del ejercicio debe ser un entero positivo');
    }
    return this.service.getExerciseDetail(toActor(req), id);
  }
}

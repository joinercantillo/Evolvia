import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ErrorResponseDto } from '../auth/auth.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import {
  CreateManualProgramDto,
  ProgramDetailResponseDto,
  ProgramListResponseDto,
} from './programs.dto';
import { ProgramActorContext, ProgramsService } from './programs.service';

interface AuthenticatedRequest {
  user: {
    sub: string;
    role: string;
  };
}

function toActor(req: AuthenticatedRequest): ProgramActorContext {
  return { userId: String(req.user.sub), role: req.user.role };
}

@ApiTags('programs')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('programs')
export class ProgramsController {
  constructor(private readonly service: ProgramsService) {}

  @Post('manual')
  @HttpCode(201)
  @Roles('ATLETA', 'ENTRENADOR', 'ADMIN')
  @ApiOperation({
    summary: 'Crear un programa de entrenamiento manual validado por reglas deterministas del Core',
  })
  @ApiResponse({ status: 201, description: 'Programa creado', type: ProgramDetailResponseDto })
  @ApiResponse({ status: 400, description: 'Datos inválidos', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: ErrorResponseDto })
  @ApiResponse({ status: 409, description: 'Allowlist desactualizada', type: ErrorResponseDto })
  @ApiResponse({ status: 422, description: 'Ejercicio bloqueado o dosificación insegura', type: ErrorResponseDto })
  createManual(@Req() req: AuthenticatedRequest, @Body() dto: CreateManualProgramDto) {
    return this.service.createManualProgram(toActor(req), dto);
  }

  @Get()
  @Roles('ATLETA', 'ENTRENADOR', 'ADMIN')
  @ApiOperation({ summary: 'Listar los programas de entrenamiento del usuario autenticado' })
  @ApiResponse({ status: 200, description: 'Listado de programas', type: ProgramListResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: ErrorResponseDto })
  list(@Req() req: AuthenticatedRequest) {
    return this.service.listPrograms(toActor(req));
  }

  @Get(':id')
  @Roles('ATLETA', 'ENTRENADOR', 'ADMIN')
  @ApiOperation({ summary: 'Consultar detalle completo de un programa por semanas y sesiones' })
  @ApiResponse({ status: 200, description: 'Detalle del programa', type: ProgramDetailResponseDto })
  @ApiResponse({ status: 400, description: 'ID inválido', type: ErrorResponseDto })
  @ApiResponse({ status: 404, description: 'Programa no encontrado', type: ErrorResponseDto })
  detail(@Req() req: AuthenticatedRequest, @Param('id', ParseIntPipe) id: number) {
    if (id <= 0) {
      throw new BadRequestException('El identificador del programa debe ser un entero positivo');
    }
    return this.service.getProgram(toActor(req), id);
  }

  @Patch(':id/activate')
  @HttpCode(200)
  @Roles('ATLETA', 'ENTRENADOR', 'ADMIN')
  @ApiOperation({ summary: 'Activar un programa revisado (bloqueado si requiere aprobación de entrenador)' })
  @ApiResponse({ status: 200, description: 'Programa activado', type: ProgramDetailResponseDto })
  @ApiResponse({ status: 400, description: 'ID inválido', type: ErrorResponseDto })
  @ApiResponse({ status: 409, description: 'Requiere aprobación de entrenador o allowlist obsoleta', type: ErrorResponseDto })
  activate(@Req() req: AuthenticatedRequest, @Param('id', ParseIntPipe) id: number) {
    if (id <= 0) {
      throw new BadRequestException('El identificador del programa debe ser un entero positivo');
    }
    return this.service.activateProgram(toActor(req), id);
  }
}

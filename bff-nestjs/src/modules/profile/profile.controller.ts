import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ErrorResponseDto } from '../auth/auth.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  ObjectiveDto,
  ObjectiveResponseDto,
  OnboardingDto,
  ProfileViewResponseDto,
  UpdateProfileDto,
} from './profile.dto';
import { ProfileService } from './profile.service';

interface AuthenticatedRequest {
  user: { sub: string; role?: string };
}

@ApiTags('profile')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('profile')
export class ProfileController {
  constructor(private readonly profile: ProfileService) {}

  @Get()
  @ApiOperation({ summary: 'Obtener perfil inicial, antropometría base y objetivos del usuario autenticado' })
  @ApiResponse({ status: 200, description: 'Perfil compuesto del usuario', type: ProfileViewResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: ErrorResponseDto })
  @ApiResponse({ status: 502, description: 'Servicio de perfil no disponible', type: ErrorResponseDto })
  getProfile(@Req() req: AuthenticatedRequest) {
    return this.profile.getProfile(req.user.sub);
  }

  @Put('onboarding')
  @ApiOperation({ summary: 'Completar y confirmar onboarding inicial (USUARIO + PERFIL_FISICO + OBJETIVO)' })
  @ApiResponse({ status: 200, description: 'Onboarding guardado', type: ProfileViewResponseDto })
  @ApiResponse({ status: 400, description: 'Datos inválidos o falta consentimiento', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: ErrorResponseDto })
  @ApiResponse({ status: 502, description: 'Servicio de perfil no disponible', type: ErrorResponseDto })
  completeOnboarding(@Req() req: AuthenticatedRequest, @Body() dto: OnboardingDto) {
    return this.profile.completeOnboarding(req.user.sub, dto);
  }

  @Patch()
  @ApiOperation({ summary: 'Editar datos personales y/o perfil físico del usuario autenticado' })
  @ApiResponse({ status: 200, description: 'Perfil actualizado', type: ProfileViewResponseDto })
  @ApiResponse({ status: 400, description: 'Datos inválidos', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: ErrorResponseDto })
  updateProfile(@Req() req: AuthenticatedRequest, @Body() dto: UpdateProfileDto) {
    return this.profile.updateProfile(req.user.sub, dto);
  }

  @Get('objectives')
  @ApiOperation({ summary: 'Listar objetivos del usuario autenticado' })
  @ApiResponse({ status: 200, description: 'Lista de objetivos', type: [ObjectiveResponseDto] })
  listObjectives(@Req() req: AuthenticatedRequest) {
    return this.profile.listObjectives(req.user.sub);
  }

  @Post('objectives')
  @ApiOperation({ summary: 'Crear nuevo objetivo para el usuario autenticado' })
  @ApiResponse({ status: 201, description: 'Objetivo creado', type: ObjectiveResponseDto })
  @ApiResponse({ status: 400, description: 'Datos inválidos', type: ErrorResponseDto })
  createObjective(@Req() req: AuthenticatedRequest, @Body() dto: ObjectiveDto) {
    return this.profile.createObjective(req.user.sub, dto);
  }

  @Put('objectives/:id')
  @ApiOperation({ summary: 'Actualizar un objetivo propio del usuario autenticado' })
  @ApiResponse({ status: 200, description: 'Objetivo actualizado', type: ObjectiveResponseDto })
  @ApiResponse({ status: 403, description: 'El objetivo pertenece a otro usuario', type: ErrorResponseDto })
  @ApiResponse({ status: 404, description: 'Objetivo no encontrado', type: ErrorResponseDto })
  updateObjective(
    @Req() req: AuthenticatedRequest,
    @Param('id') objectiveId: string,
    @Body() dto: ObjectiveDto,
  ) {
    return this.profile.updateObjective(req.user.sub, objectiveId, dto);
  }

  @Delete('objectives/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Eliminar un objetivo propio del usuario autenticado' })
  @ApiResponse({ status: 204, description: 'Objetivo eliminado' })
  @ApiResponse({ status: 403, description: 'El objetivo pertenece a otro usuario', type: ErrorResponseDto })
  @ApiResponse({ status: 404, description: 'Objetivo no encontrado', type: ErrorResponseDto })
  deleteObjective(@Req() req: AuthenticatedRequest, @Param('id') objectiveId: string) {
    return this.profile.deleteObjective(req.user.sub, objectiveId);
  }
}


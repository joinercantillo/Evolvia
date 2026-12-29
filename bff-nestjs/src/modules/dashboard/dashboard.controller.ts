import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ErrorResponseDto } from '../auth/auth.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import {
  AdminDashboardSummaryDto,
  AthleteDashboardSummaryDto,
  TrainerDashboardSummaryDto,
} from './dashboard.dto';
import { DashboardService } from './dashboard.service';

interface AuthenticatedRequest {
  user: {
    sub: string;
    role: string;
  };
}

@ApiTags('dashboard')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('athlete')
  @Roles('ATLETA', 'ADMIN')
  @ApiOperation({ summary: 'Obtener resumen agregado del dashboard para Atleta (o Admin)' })
  @ApiResponse({ status: 200, type: AthleteDashboardSummaryDto })
  @ApiResponse({ status: 401, type: ErrorResponseDto })
  @ApiResponse({ status: 403, type: ErrorResponseDto })
  getAthleteDashboard(@Req() req: AuthenticatedRequest) {
    return this.dashboardService.getAthleteDashboard({
      userId: String(req.user.sub),
      role: req.user.role,
    });
  }

  @Get('trainer')
  @Roles('ENTRENADOR', 'ADMIN')
  @ApiOperation({ summary: 'Obtener resumen agregado del dashboard para Entrenador (o Admin)' })
  @ApiResponse({ status: 200, type: TrainerDashboardSummaryDto })
  @ApiResponse({ status: 401, type: ErrorResponseDto })
  @ApiResponse({ status: 403, type: ErrorResponseDto })
  getTrainerDashboard(@Req() req: AuthenticatedRequest) {
    return this.dashboardService.getTrainerDashboard({
      userId: String(req.user.sub),
      role: req.user.role,
    });
  }

  @Get('admin')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Obtener resumen agregado del dashboard para Administrador' })
  @ApiResponse({ status: 200, type: AdminDashboardSummaryDto })
  @ApiResponse({ status: 401, type: ErrorResponseDto })
  @ApiResponse({ status: 403, type: ErrorResponseDto })
  getAdminDashboard(@Req() req: AuthenticatedRequest) {
    return this.dashboardService.getAdminDashboard({
      userId: String(req.user.sub),
      role: req.user.role,
    });
  }
}

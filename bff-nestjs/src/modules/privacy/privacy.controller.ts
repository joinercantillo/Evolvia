import { Body, Controller, Get, Param, Patch, Post, Put, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { DeletionRequestCreateDto, RevokeConsentDto, TrainerConsentDto, TrainerConsentReviewDto, UpsertConsentDto } from './privacy.dto';
import { PrivacyService } from './privacy.service';

interface AuthenticatedRequest {
  user: { sub: string; role?: string };
}

@ApiTags('privacy')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('privacy')
export class PrivacyController {
  constructor(private readonly privacy: PrivacyService) {}

  @Get('consents')
  @ApiOperation({ summary: 'Consultar consentimientos generales del usuario autenticado' })
  listConsents(@Req() req: AuthenticatedRequest) {
    return this.privacy.listConsents(req.user.sub);
  }

  @Post('consents')
  @ApiOperation({ summary: 'Registrar o actualizar un consentimiento general' })
  upsertConsent(@Req() req: AuthenticatedRequest, @Body() dto: UpsertConsentDto) {
    return this.privacy.upsertConsent(req.user.sub, dto);
  }

  @Post('consents/:consentId/revoke')
  @ApiOperation({ summary: 'Revocar un consentimiento general' })
  revokeConsent(
    @Req() req: AuthenticatedRequest,
    @Param('consentId') consentId: string,
    @Body() dto: RevokeConsentDto,
  ) {
    return this.privacy.revokeConsent(req.user.sub, consentId, dto);
  }

  @Get('trainer-consent')
  @Roles('ENTRENADOR')
  @ApiOperation({ summary: 'Consultar consentimiento del entrenador autenticado' })
  getTrainerConsent(@Req() req: AuthenticatedRequest) {
    return this.privacy.getTrainerConsent(req.user.sub);
  }

  @Put('trainer-consent')
  @Roles('ENTRENADOR')
  @ApiOperation({ summary: 'Registrar o actualizar consentimiento del entrenador autenticado' })
  saveTrainerConsent(@Req() req: AuthenticatedRequest, @Body() dto: TrainerConsentDto) {
    return this.privacy.saveTrainerConsent(req.user.sub, dto);
  }

  @Patch('trainers/:trainerId/consent/review')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Revisar consentimiento de entrenador' })
  reviewTrainerConsent(
    @Req() req: AuthenticatedRequest,
    @Param('trainerId') trainerId: string,
    @Body() dto: TrainerConsentReviewDto,
  ) {
    return this.privacy.reviewTrainerConsent(trainerId, req.user.sub, dto);
  }

  @Get('export')
  @ApiOperation({ summary: 'Exportar datos del usuario autenticado' })
  exportUserData(@Req() req: AuthenticatedRequest) {
    return this.privacy.exportUserData(req.user.sub);
  }

  @Post('deletion-requests')
  @ApiOperation({ summary: 'Crear solicitud de eliminación' })
  createDeletionRequest(@Req() req: AuthenticatedRequest, @Body() dto: DeletionRequestCreateDto) {
    return this.privacy.createDeletionRequest(req.user.sub, dto);
  }

  @Get('deletion-requests')
  @ApiOperation({ summary: 'Consultar solicitudes de eliminación' })
  listDeletionRequests(@Req() req: AuthenticatedRequest) {
    return this.privacy.listDeletionRequests(req.user.sub);
  }
}

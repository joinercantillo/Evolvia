import {
  Body,
  Controller,
  Param,
  Post,
  Get,
  Patch,
  Req,
  UseGuards,
  HttpCode,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags, ApiParam } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { CreateConversationDto } from '../dto/create-conversation.dto';
import { SendMessageDto } from '../dto/send-message.dto';
import { EditProposalDto } from '../dto/edit-proposal.dto';
import { ConversationResponseDto } from '../dto/conversation-response.dto';
import { ProposalResponseDto } from '../dto/proposal-response.dto';
import { ConfirmationResponseDto } from '../dto/confirmation-response.dto';
import { ConversationService } from '../services/conversation.service';
import { ProposalService } from '../services/proposal.service';
import { ConfirmationService } from '../services/confirmation.service';
import {
  ManualFormRecommendedException,
  ProposalTransitionException,
} from '../exceptions/ai-assistant.exceptions';
import { ErrorResponseDto } from '../../auth/auth.dto';

/**
 * HU-014 - Asistente de IA conversacional para el registro del perfil.
 *
 * Endpoints bajo /api/v1/ai-assistant (prefijo global configurado en app.module).
 * Todos protegidos por JWT. Las conversaciones pertenecen al usuario autenticado
 * (req.user.sub) y nunca se pueden consultar ni modificar de terceros.
 *
 * Reglas criticas:
 * - El LLM propone, NestJS valida, el usuario decide, Core persiste.
 * - Solo los datos CONFIRMED se envian a Core, y solo en el envio final explicito.
 * - Editar un dato confirmado lo devuelve a PENDING (nunca se modifica en silencio).
 */
@ApiTags('ai-assistant')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('ai-assistant')
export class AiAssistantController {
  constructor(
    private readonly conversation: ConversationService,
    private readonly proposal: ProposalService,
    private readonly confirmation: ConfirmationService,
  ) {}

  @Post('conversations')
  @HttpCode(201)
  @ApiOperation({ summary: 'Crear una conversacion del asistente (opcional con mensaje inicial)' })
  @ApiResponse({ status: 201, description: 'Conversacion creada', type: ConversationResponseDto })
  @ApiResponse({ status: 400, description: 'Datos invalidos', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o invalido', type: ErrorResponseDto })
  @ApiResponse({ status: 429, description: 'Demasiadas solicitudes', type: ErrorResponseDto })
  async create(@Req() req: { user: { sub: string } }, @Body() dto: CreateConversationDto) {
    const result = await this.conversation.createConversation(req.user.sub, dto.mensaje);
    return result;
  }

  @Post('conversations/:id/messages')
  @ApiOperation({ summary: 'Enviar un mensaje y recibir propuestas estructuradas' })
  @ApiParam({ name: 'id', type: String })
  @ApiResponse({ status: 200, description: 'Propuestas generadas', type: ConversationResponseDto })
  @ApiResponse({ status: 400, description: 'Datos invalidos o formulario manual recomendado', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o invalido', type: ErrorResponseDto })
  @ApiResponse({ status: 404, description: 'Conversacion no encontrada o expirada', type: ErrorResponseDto })
  @ApiResponse({ status: 429, description: 'Demasiadas solicitudes', type: ErrorResponseDto })
  async sendMessage(
    @Req() req: { user: { sub: string } },
    @Param('id') conversationId: string,
    @Body() dto: SendMessageDto,
  ) {
    return this.conversation.sendMessage(conversationId, req.user.sub, dto.mensaje);
  }

  @Get('conversations/:id')
  @ApiOperation({ summary: 'Consultar el estado de una conversacion y sus propuestas' })
  @ApiParam({ name: 'id', type: String })
  @ApiResponse({ status: 200, description: 'Estado de la conversacion', type: ConversationResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o invalido', type: ErrorResponseDto })
  @ApiResponse({ status: 404, description: 'Conversacion no encontrada o expirada', type: ErrorResponseDto })
  async get(@Req() req: { user: { sub: string } }, @Param('id') conversationId: string) {
    return this.conversation.getConversation(conversationId, req.user.sub);
  }

  @Patch('conversations/:id/proposals/:proposalId')
  @ApiOperation({ summary: 'Editar el valor de una propuesta individual (vuelve a PENDING)' })
  @ApiParam({ name: 'id', type: String })
  @ApiParam({ name: 'proposalId', type: String })
  @ApiResponse({ status: 200, description: 'Propuesta editada', type: ProposalResponseDto })
  @ApiResponse({ status: 400, description: 'Transicion no permitida o valor invalido', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o invalido', type: ErrorResponseDto })
  @ApiResponse({ status: 404, description: 'Propuesta no encontrada', type: ErrorResponseDto })
  async edit(
    @Req() req: { user: { sub: string } },
    @Param('id') conversationId: string,
    @Param('proposalId') proposalId: string,
    @Body() dto: EditProposalDto,
  ) {
    return this.proposal.editProposal(conversationId, req.user.sub, proposalId, dto.value);
  }

  @Post('conversations/:id/proposals/:proposalId/confirm')
  @HttpCode(200)
  @ApiOperation({ summary: 'Confirmar un dato individualmente' })
  @ApiParam({ name: 'id', type: String })
  @ApiParam({ name: 'proposalId', type: String })
  @ApiResponse({ status: 200, description: 'Dato confirmado', type: ProposalResponseDto })
  @ApiResponse({ status: 400, description: 'La propuesta no esta en PENDING', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o invalido', type: ErrorResponseDto })
  @ApiResponse({ status: 404, description: 'Propuesta no encontrada', type: ErrorResponseDto })
  async confirmOne(
    @Req() req: { user: { sub: string } },
    @Param('id') conversationId: string,
    @Param('proposalId') proposalId: string,
  ) {
    return this.proposal.confirmProposal(conversationId, req.user.sub, proposalId);
  }

  @Post('conversations/:id/proposals/:proposalId/discard')
  @HttpCode(200)
  @ApiOperation({ summary: 'Descartar un dato individualmente' })
  @ApiParam({ name: 'id', type: String })
  @ApiParam({ name: 'proposalId', type: String })
  @ApiResponse({ status: 200, description: 'Dato descartado', type: ProposalResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o invalido', type: ErrorResponseDto })
  @ApiResponse({ status: 404, description: 'Propuesta no encontrada', type: ErrorResponseDto })
  async discard(
    @Req() req: { user: { sub: string } },
    @Param('id') conversationId: string,
    @Param('proposalId') proposalId: string,
  ) {
    return this.proposal.discardProposal(conversationId, req.user.sub, proposalId);
  }

  @Post('conversations/:id/confirm')
  @HttpCode(200)
  @ApiOperation({ summary: 'Enviar al Core exclusivamente los datos confirmados (explícito)' })
  @ApiParam({ name: 'id', type: String })
  @ApiResponse({ status: 200, description: 'Confirmaciones enviadas al Core', type: ConfirmationResponseDto })
  @ApiResponse({ status: 400, description: 'No hay propuestas confirmadas', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Token requerido o invalido', type: ErrorResponseDto })
  @ApiResponse({ status: 404, description: 'Conversacion no encontrada o expirada', type: ErrorResponseDto })
  @ApiResponse({ status: 502, description: 'Core no disponible', type: ErrorResponseDto })
  async confirmAll(@Req() req: { user: { sub: string } }, @Param('id') conversationId: string) {
    return this.confirmation.sendConfirmed(conversationId, req.user.sub);
  }
}

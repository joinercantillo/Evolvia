import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  ConnectedSocket,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Inject } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { EmergencyService } from './emergency.service';

interface AuthenticatedSocket extends Socket {
  userId?: string;
  userRole?: string;
}

/**
 * Gateway WebSocket HU-020 — Alertas de emergencia.
 *
 * Autentica conexiones mediante JWT (extraído de handshake.auth.token).
 * Los entrenadores se unen a su sala personal `trainer:{trainerId}` para
 * recibir alertas de emergencia exclusivamente dirigidas a ellos.
 * Los atletas se unen a su sala `user:{userId}` para recibir confirmaciones
 * de estado de entrega.
 *
 * Estados de entrega diferenciados:
 *  - CREATED: evento registrado en Core
 *  - PENDING_DELIVERY: alerta preparada para enviar
 *  - SENT: mensaje enviado al gateway
 *  - DELIVERED: mensaje recibido por el cliente del entrenador
 *  - ACKNOWLEDGED: entrenador reconoció recepción
 *  - FAILED: error de entrega
 *
 * El cliente nunca elige al entrenador destinatario; el servidor lo determina.
 */
@WebSocketGateway({
  cors: {
    origin: process.env.CORS_ORIGIN ?? '*',
    credentials: true,
  },
  namespace: '/emergency',
})
export class EmergencyGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(EmergencyGateway.name);

  // Mapa de socket IDs por entrenador: trainerId -> Set<socketId>
  private readonly trainerSockets = new Map<string, Set<string>>();
  // Mapa inversa: socketId -> trainerId
  private readonly socketToTrainer = new Map<string, string>();
  // Mapa de socket IDs por atleta: userId -> Set<socketId>
  private readonly userSockets = new Map<string, Set<string>>();
  // Mapa inversa: socketId -> userId
  private readonly socketToUser = new Map<string, string>();

  constructor(
    @Inject(EmergencyService) private readonly emergencyService: EmergencyService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  afterInit(server: Server) {
    this.logger.log('EmergencyGateway inicializado (namespace /emergency)');
  }

  async handleConnection(client: AuthenticatedSocket) {
    try {
      const token = this.extractToken(client);
      if (!token) {
        this.logger.warn(`Conexión WebSocket sin token: ${client.id}`);
        client.disconnect();
        return;
      }

      const payload = await this.jwt.verifyAsync(token);
      client.userId = String(payload.sub);
      client.userRole = String(payload.role);

      if (client.userRole === 'ENTRENADOR') {
        this.addTrainerSocket(client.userId, client.id);
        client.join(`trainer:${client.userId}`);
        this.logger.log(`Entrenador conectado: ${client.userId} (socket ${client.id})`);
      } else if (client.userRole === 'ATLETA') {
        this.addUserSocket(client.userId, client.id);
        client.join(`user:${client.userId}`);
        this.logger.log(`Atleta conectado: ${client.userId} (socket ${client.id})`);
      }

      client.emit('authenticated', {
        userId: client.userId,
        role: client.userRole,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Error autenticando WebSocket: ${client.id}`, errMsg);
      client.disconnect();
    }
  }

  handleDisconnect(client: AuthenticatedSocket) {
    if (client.userRole === 'ENTRENADOR' && client.userId) {
      this.removeTrainerSocket(client.userId, client.id);
      this.logger.log(`Entrenador desconectado: ${client.userId} (socket ${client.id})`);
    } else if (client.userRole === 'ATLETA' && client.userId) {
      this.removeUserSocket(client.userId, client.id);
      this.logger.log(`Atleta desconectado: ${client.userId} (socket ${client.id})`);
    }
  }

  @SubscribeMessage('emergency.subscribe')
  handleSubscribe(@ConnectedSocket() client: AuthenticatedSocket) {
    if (client.userRole === 'ENTRENADOR' && client.userId) {
      client.join(`trainer:${client.userId}`);
      return { event: 'subscribed', room: `trainer:${client.userId}` };
    }
    if (client.userRole === 'ATLETA' && client.userId) {
      client.join(`user:${client.userId}`);
      return { event: 'subscribed', room: `user:${client.userId}` };
    }
    return { event: 'error', message: 'No autorizado para suscribirse' };
  }

  /**
   * Envía una alerta de emergencia al entrenador autorizado.
   * El trainerId lo determina el servidor (nunca el cliente).
   */
  sendTrainerAlert(
    trainerId: string,
    event: {
      eventId: number;
      userId: number;
      type: string;
      status: string;
      deliveryStatus: string;
      timestamp: string;
    },
  ) {
    const room = `trainer:${trainerId}`;
    this.server.to(room).emit('emergency.alert', {
      ...event,
      deliveredAt: new Date().toISOString(),
    });
    this.logger.log(`Alerta de emergencia enviada a trainer ${trainerId} (evento ${event.eventId})`);
  }

  /**
   * Notifica al atleta el cambio de estado de entrega de su alerta.
   */
  sendDeliveryUpdate(
    userId: string,
    update: {
      eventId: number;
      deliveryStatus: string;
      acknowledged: boolean;
      timestamp: string;
    },
  ) {
    const room = `user:${userId}`;
    this.server.to(room).emit('emergency.delivery.update', update);
    this.logger.log(`Actualización de entrega enviada a user ${userId} (evento ${update.eventId})`);
  }

  /**
   * Notifica al atleta que el entrenador reconoció la recepción.
   */
  sendAcknowledgment(
    userId: string,
    data: {
      eventId: number;
      trainerId: string;
      acknowledgedAt: string;
    },
  ) {
    const room = `user:${userId}`;
    this.server.to(room).emit('emergency.acknowledged', data);
    this.logger.log(`Reconocimiento notificado a user ${userId} (evento ${data.eventId})`);
  }

  isTrainerConnected(trainerId: string): boolean {
    const sockets = this.trainerSockets.get(trainerId);
    return Boolean(sockets && sockets.size > 0);
  }

  getConnectedTrainers(): string[] {
    return Array.from(this.trainerSockets.keys());
  }

  private extractToken(client: AuthenticatedSocket): string | undefined {
    const auth = client.handshake.auth?.token ?? client.handshake.headers?.authorization;
    if (!auth) return undefined;
    if (auth.startsWith('Bearer ')) {
      return auth.slice(7);
    }
    return auth;
  }

  private addTrainerSocket(trainerId: string, socketId: string) {
    if (!this.trainerSockets.has(trainerId)) {
      this.trainerSockets.set(trainerId, new Set());
    }
    this.trainerSockets.get(trainerId)!.add(socketId);
    this.socketToTrainer.set(socketId, trainerId);
  }

  private removeTrainerSocket(trainerId: string, socketId: string) {
    const sockets = this.trainerSockets.get(trainerId);
    if (sockets) {
      sockets.delete(socketId);
      if (sockets.size === 0) {
        this.trainerSockets.delete(trainerId);
      }
    }
    this.socketToTrainer.delete(socketId);
  }

  private addUserSocket(userId: string, socketId: string) {
    if (!this.userSockets.has(userId)) {
      this.userSockets.set(userId, new Set());
    }
    this.userSockets.get(userId)!.add(socketId);
    this.socketToUser.set(socketId, userId);
  }

  private removeUserSocket(userId: string, socketId: string) {
    const sockets = this.userSockets.get(userId);
    if (sockets) {
      sockets.delete(socketId);
      if (sockets.size === 0) {
        this.userSockets.delete(userId);
      }
    }
    this.socketToUser.delete(socketId);
  }
}

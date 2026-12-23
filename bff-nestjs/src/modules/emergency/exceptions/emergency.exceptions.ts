import { BadRequestException, ForbiddenException, NotFoundException, GatewayTimeoutException } from '@nestjs/common';

export class EmergencyException extends BadRequestException {
  constructor(message: string) {
    super(message);
  }
}

export class EmergencyNotAuthorizedException extends ForbiddenException {
  constructor(message: string = 'No autorizado para realizar esta acción de emergencia') {
    super(message);
  }
}

export class EmergencyNotFoundException extends NotFoundException {
  constructor(message: string = 'Evento de emergencia no encontrado') {
    super(message);
  }
}

export class EmergencyCoreUnavailableException extends GatewayTimeoutException {
  constructor(message: string = 'Servicio de Core no disponible para registrar el evento de emergencia') {
    super(message);
  }
}

export class EmergencyIntegrationNotAvailableException extends BadRequestException {
  constructor(detail: string) {
    super(`Integración no disponible: ${detail}`);
  }
}

export class EmergencyCreateDto {
  readonly type!: 'DOLORE' | 'EMERGENCIA';
  readonly sessionId?: number;
  readonly idempotencyKey!: string;
}

export class EmergencyEventResponseDto {
  readonly id!: number;
  readonly userId!: number;
  readonly sessionId?: number;
  readonly type!: string;
  readonly status!: string;
  readonly deliveryStatus!: string;
  readonly acknowledged!: boolean;
  readonly idempotencyKey!: string;
  readonly trainerDestinationId?: number;
}

export class EmergencyReportResponseDto {
  readonly eventId!: number;
  readonly status!: string;
  readonly deliveryStatus!: string;
  readonly message!: string;
  readonly trainerMayNotRespond!: boolean;
  readonly protocol!: EmergencyProtocolDto;
}

export class EmergencyDeliveryUpdateDto {
  readonly eventId!: number;
  readonly deliveryStatus!: 'PENDING_DELIVERY' | 'SENT' | 'DELIVERED' | 'ACKNOWLEDGED' | 'FAILED' | 'EXPIRED';
  readonly trainerDestinationId?: number;
}

export class EmergencyAcknowledgeDto {
  readonly eventId!: number;
}

export class EmergencyResolveDto {
  readonly eventId!: number;
  readonly resolution!: string;
}

export class EmergencyProtocolDto {
  readonly title!: string;
  readonly message!: string;
  readonly steps!: string[];
  readonly contactEmergencyServices!: boolean;
  readonly trainerMayNotRespond!: boolean;
}

export class EmergencyErrorDto {
  readonly statusCode!: number;
  readonly message!: string;
  readonly timestamp!: string;
}

export class EmergencyTrainerAuthorizationDto {
  readonly trainerId!: number;
  readonly isCertified!: boolean;
  readonly isAuthorized!: boolean;
  readonly isConnected!: boolean;
}

export type EmergencyType = 'DOLORE' | 'EMERGENCIA';

export type DeliveryStatus =
  | 'PENDING_DELIVERY'
  | 'SENT'
  | 'DELIVERED'
  | 'ACKNOWLEDGED'
  | 'FAILED'
  | 'EXPIRED';

export type EmergencyStatus =
  | 'CREATED'
  | 'PENDING_DELIVERY'
  | 'SENT'
  | 'DELIVERED'
  | 'ACKNOWLEDGED'
  | 'FAILED'
  | 'EXPIRED';

export interface EmergencyCreateRequest {
  type: EmergencyType;
  sessionId?: number;
  idempotencyKey: string;
}

export interface EmergencyEventResponse {
  id: number;
  userId: number;
  sessionId?: number;
  type: string;
  status: EmergencyStatus;
  deliveryStatus: DeliveryStatus;
  acknowledged: boolean;
  idempotencyKey: string;
}

export interface EmergencyDeliveryUpdateRequest {
  eventId: number;
  deliveryStatus: DeliveryStatus;
  trainerDestinationId?: number;
}

export interface EmergencyAcknowledgeRequest {
  eventId: number;
}

export interface EmergencyResolveRequest {
  eventId: number;
  trainerId: number;
  resolution: string;
}

export interface EmergencyProtocol {
  title: string;
  message: string;
  steps: string[];
  contactEmergencyServices: boolean;
  trainerMayNotRespond: boolean;
}

export interface EmergencyReportResult {
  eventId: number;
  status: EmergencyStatus;
  deliveryStatus: DeliveryStatus;
  message: string;
  trainerMayNotRespond: boolean;
  protocol: EmergencyProtocol;
}

export interface EmergencyError {
  statusCode: number;
  message: string;
}

export interface TrainerConnectionInfo {
  trainerId: number;
  isConnected: boolean;
  isCertified: boolean;
  isAuthorized: boolean;
}

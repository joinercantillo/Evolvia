import { HttpService } from '@nestjs/axios';
import { BadGatewayException, HttpException, Injectable } from '@nestjs/common';
import { isAxiosError } from 'axios';
import { firstValueFrom, Observable } from 'rxjs';
import { AxiosResponse } from 'axios';
import { DeletionRequestCreateDto, RevokeConsentDto, TrainerConsentDto, TrainerConsentReviewDto, UpsertConsentDto } from './privacy.dto';

@Injectable()
export class PrivacyService {
  constructor(private readonly http: HttpService) {}

  listConsents(userId: string) {
    return this.callCore(() => this.http.get(`/internal/v1/users/${encodeURIComponent(userId)}/consents`));
  }

  upsertConsent(userId: string, dto: UpsertConsentDto) {
    return this.callCore(() => this.http.post(`/internal/v1/users/${encodeURIComponent(userId)}/consents`, dto));
  }

  revokeConsent(userId: string, consentId: string, dto?: RevokeConsentDto) {
    return this.callCore(() => this.http.post(
      `/internal/v1/users/${encodeURIComponent(userId)}/consents/${encodeURIComponent(consentId)}/revoke`,
      dto ?? {},
    ));
  }

  getTrainerConsent(trainerId: string) {
    return this.callCore(() => this.http.get(`/internal/v1/trainers/${encodeURIComponent(trainerId)}/consent`));
  }

  saveTrainerConsent(trainerId: string, dto: TrainerConsentDto) {
    return this.callCore(() => this.http.put(
      `/internal/v1/trainers/${encodeURIComponent(trainerId)}/consent`,
      {
        entrenador_id: trainerId,
        acepta_tratamiento_datos: dto.acepta_tratamiento_datos,
        fecha_consentimiento: dto.fecha_consentimiento,
        url_certificado: dto.url_certificado,
      },
    ));
  }

  reviewTrainerConsent(trainerId: string, reviewerId: string, dto: TrainerConsentReviewDto) {
    return this.callCore(() => this.http.patch(
      `/internal/v1/trainers/${encodeURIComponent(trainerId)}/consent/review`,
      dto,
      {
        headers: {
          'X-Internal-User-Id': reviewerId,
          'X-Internal-User-Role': 'ADMIN',
        },
      },
    ));
  }

  exportUserData(userId: string) {
    return this.callCore(() => this.http.get(`/internal/v1/users/${encodeURIComponent(userId)}/export`));
  }

  createDeletionRequest(userId: string, dto?: DeletionRequestCreateDto) {
    return this.callCore(() => this.http.post(
      `/internal/v1/users/${encodeURIComponent(userId)}/deletion-requests`,
      dto ?? {},
    ));
  }

  listDeletionRequests(userId: string) {
    return this.callCore(() => this.http.get(`/internal/v1/users/${encodeURIComponent(userId)}/deletion-requests`));
  }

  private async callCore<T>(request: () => Observable<AxiosResponse<any>>): Promise<T> {
    try {
      const response = await firstValueFrom(request());
      return response.data as T;
    } catch (error) {
      if (isAxiosError(error)) {
        const status = error.response?.status ?? 0;
        const data = error.response?.data;
        const message = typeof data === 'object' && data !== null && 'message' in data
          ? String((data as { message?: unknown }).message ?? '')
          : '';
        if ([400, 401, 403, 404, 409].includes(status)) {
          throw new HttpException(message || 'Error de privacidad', status);
        }
      }
      throw new BadGatewayException('Servicio de privacidad no disponible');
    }
  }
}

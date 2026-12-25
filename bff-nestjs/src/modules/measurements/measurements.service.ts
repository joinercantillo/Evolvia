import { HttpService } from '@nestjs/axios';
import { BadGatewayException, BadRequestException, HttpException, Injectable } from '@nestjs/common';
import { isAxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';
import {
  CreateMeasurementDto,
  LatestMeasurementResponseDto,
  ListMeasurementsQueryDto,
  ListProgressQueryDto,
  MeasurementListResponseDto,
  MeasurementResponseDto,
  ProgressRecordListResponseDto,
} from './measurements.dto';

export interface ActorContext {
  userId: string;
  role: string;
  correlationId?: string;
}

const FALLBACK_MESSAGES: Record<number, string> = {
  400: 'Datos de medición inválidos',
  401: 'No autorizado',
  403: 'Acceso denegado',
  404: 'Recurso no encontrado',
  409: 'Conflicto de integridad',
};

@Injectable()
export class MeasurementsService {
  constructor(private readonly http: HttpService) {}

  createMeasurement(
    actor: ActorContext,
    targetUserId: string,
    dto: CreateMeasurementDto,
  ): Promise<MeasurementResponseDto> {
    this.validateAtLeastOneMeasure(dto);
    this.validateDateNotFuture(dto.date);

    const payload = {
      date: dto.date,
      weightKg: dto.weightKg ?? null,
      bodyFatPercentage: dto.bodyFatPercentage ?? null,
      waistCircumferenceCm: dto.waistCircumferenceCm ?? null,
      hipCircumferenceCm: dto.hipCircumferenceCm ?? null,
    };

    return this.execute(() =>
      this.http.post<MeasurementResponseDto>(
        `/internal/users/${encodeURIComponent(targetUserId)}/measurements`,
        payload,
        { headers: this.actorHeaders(actor) },
      ),
    );
  }

  listMeasurements(
    actor: ActorContext,
    targetUserId: string,
    query: ListMeasurementsQueryDto,
  ): Promise<MeasurementListResponseDto> {
    this.validateDateRange(query.from, query.to);
    const params: Record<string, string> = {};
    if (query.from) params.from = query.from;
    if (query.to) params.to = query.to;

    return this.execute(() =>
      this.http.get<MeasurementListResponseDto>(
        `/internal/users/${encodeURIComponent(targetUserId)}/measurements`,
        {
          headers: this.actorHeaders(actor),
          params,
        },
      ),
    );
  }

  getLatestMeasurement(actor: ActorContext, targetUserId: string): Promise<LatestMeasurementResponseDto> {
    return this.execute(() =>
      this.http.get<LatestMeasurementResponseDto>(
        `/internal/users/${encodeURIComponent(targetUserId)}/measurements/latest`,
        { headers: this.actorHeaders(actor) },
      ),
    );
  }

  listProgress(
    actor: ActorContext,
    targetUserId: string,
    query: ListProgressQueryDto,
  ): Promise<ProgressRecordListResponseDto> {
    this.validateDateRange(query.from, query.to);
    const params: Record<string, string> = {};
    if (query.from) params.from = query.from;
    if (query.to) params.to = query.to;
    if (query.indicator) params.indicator = query.indicator;

    return this.execute(() =>
      this.http.get<ProgressRecordListResponseDto>(
        `/internal/users/${encodeURIComponent(targetUserId)}/measurements/progress`,
        {
          headers: this.actorHeaders(actor),
          params,
        },
      ),
    );
  }

  private validateAtLeastOneMeasure(dto: CreateMeasurementDto): void {
    const hasAny =
      (dto.weightKg !== undefined && dto.weightKg !== null) ||
      (dto.bodyFatPercentage !== undefined && dto.bodyFatPercentage !== null) ||
      (dto.waistCircumferenceCm !== undefined && dto.waistCircumferenceCm !== null) ||
      (dto.hipCircumferenceCm !== undefined && dto.hipCircumferenceCm !== null);
    if (!hasAny) {
      throw new BadRequestException('Debes registrar al menos una medida antropométrica');
    }
  }

  private validateDateNotFuture(dateIso: string): void {
    const parsed = this.parseIsoDate(dateIso);
    if (!parsed) {
      throw new BadRequestException('La fecha de la medición es inválida');
    }
    const now = new Date();
    const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    if (parsed > todayUtc) {
      throw new BadRequestException('La fecha de la medición no puede ser futura');
    }
  }

  private validateDateRange(from?: string, to?: string): void {
    const fromDate = from ? this.parseIsoDate(from) : null;
    const toDate = to ? this.parseIsoDate(to) : null;
    if (from && !fromDate) {
      throw new BadRequestException('Fecha inicial (from) inválida');
    }
    if (to && !toDate) {
      throw new BadRequestException('Fecha final (to) inválida');
    }
    if (fromDate && toDate && fromDate > toDate) {
      throw new BadRequestException('La fecha inicial (from) no puede ser posterior a la fecha final (to)');
    }
  }

  private parseIsoDate(raw: string): Date | null {
    const parts = raw.split('-').map(Number);
    if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
      return null;
    }
    const [year, month, day] = parts;
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
      Number.isNaN(date.getTime()) ||
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      return null;
    }
    return date;
  }

  private actorHeaders(actor: ActorContext): Record<string, string> {
    const headers: Record<string, string> = {
      'X-Actor-User-Id': String(actor.userId),
      'X-Actor-Role': actor.role,
    };
    if (actor.correlationId) {
      headers['X-Correlation-Id'] = actor.correlationId;
    }
    return headers;
  }

  private async execute<T>(request: () => ReturnType<HttpService['get']>): Promise<T> {
    try {
      const res = await firstValueFrom(request());
      return res.data as T;
    } catch (error) {
      if (isAxiosError(error)) {
        const status = error.response?.status ?? 0;
        if (FALLBACK_MESSAGES[status]) {
          const coreMessage =
            typeof error.response?.data?.message === 'string'
              ? error.response.data.message
              : FALLBACK_MESSAGES[status];
          throw new HttpException(coreMessage, status);
        }
      }
      throw new BadGatewayException('Servicio de mediciones no disponible');
    }
  }
}

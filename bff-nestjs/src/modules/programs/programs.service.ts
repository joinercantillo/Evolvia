import { HttpService } from '@nestjs/axios';
import { BadGatewayException, HttpException, Injectable } from '@nestjs/common';
import { isAxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';
import {
  CreateManualProgramDto,
  ProgramDetailResponseDto,
  ProgramListResponseDto,
} from './programs.dto';

export interface ProgramActorContext {
  userId: string;
  role: string;
}

const FALLBACK_MESSAGES: Record<number, string> = {
  400: 'Datos del programa inválidos',
  401: 'No autorizado',
  403: 'Acceso denegado',
  404: 'Programa o recurso no encontrado',
  409: 'El programa no puede activarse en su estado actual',
  422: 'El programa contiene ejercicios bloqueados o dosificación insegura',
};

@Injectable()
export class ProgramsService {
  constructor(private readonly http: HttpService) {}

  createManualProgram(
    actor: ProgramActorContext,
    dto: CreateManualProgramDto,
  ): Promise<ProgramDetailResponseDto> {
    const payload = {
      ...dto,
      origin: 'MANUAL',
    };
    return this.execute(() =>
      this.http.post<ProgramDetailResponseDto>(
        `/internal/users/${encodeURIComponent(actor.userId)}/programs`,
        payload,
        { headers: this.actorHeaders(actor) },
      ),
    );
  }

  listPrograms(actor: ProgramActorContext): Promise<ProgramListResponseDto> {
    return this.execute(() =>
      this.http.get<ProgramListResponseDto>(
        `/internal/users/${encodeURIComponent(actor.userId)}/programs`,
        { headers: this.actorHeaders(actor) },
      ),
    );
  }

  getProgram(actor: ProgramActorContext, programId: number): Promise<ProgramDetailResponseDto> {
    return this.execute(() =>
      this.http.get<ProgramDetailResponseDto>(
        `/internal/users/${encodeURIComponent(actor.userId)}/programs/${programId}`,
        { headers: this.actorHeaders(actor) },
      ),
    );
  }

  activateProgram(actor: ProgramActorContext, programId: number): Promise<ProgramDetailResponseDto> {
    return this.execute(() =>
      this.http.patch<ProgramDetailResponseDto>(
        `/internal/users/${encodeURIComponent(actor.userId)}/programs/${programId}/activate`,
        {},
        { headers: this.actorHeaders(actor) },
      ),
    );
  }

  private actorHeaders(actor: ProgramActorContext): Record<string, string> {
    return {
      'X-Actor-User-Id': String(actor.userId),
      'X-Actor-Role': actor.role,
    };
  }

  private async execute<T>(request: () => ReturnType<HttpService['get']>): Promise<T> {
    try {
      const res = await firstValueFrom(request());
      return res.data as T;
    } catch (error) {
      if (isAxiosError(error)) {
        const status = error.response?.status ?? 0;
        if (FALLBACK_MESSAGES[status]) {
          const data = error.response?.data as { message?: string; errorCode?: string } | undefined;
          const message = typeof data?.message === 'string' ? data.message : FALLBACK_MESSAGES[status];
          const body = data?.errorCode ? { message, errorCode: data.errorCode } : message;
          throw new HttpException(body, status);
        }
      }
      throw new BadGatewayException('Servicio de programas de entrenamiento no disponible');
    }
  }
}

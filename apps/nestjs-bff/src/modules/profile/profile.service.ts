import { HttpService } from '@nestjs/axios';
import {
  BadGatewayException,
  BadRequestException,
  HttpException,
  Injectable,
} from '@nestjs/common';
import { isAxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';
import {
  ObjectiveDto,
  ObjectiveResponseDto,
  OnboardingDto,
  ProfileViewResponseDto,
  UpdateProfileDto,
} from './profile.dto';

export const SENSITIVE_DATA_NOTICE =
  'Los datos personales, medidas corporales y condiciones médicas declaradas son datos sensibles que EVOLVIA utiliza únicamente para adaptar tu plan de entrenamiento con seguridad. No constituyen diagnóstico médico ni sustituyen valoración clínica profesional.';

interface CoreUserProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  birthDate: string | null;
  gender: string | null;
  registrationDate: string;
}

interface CorePhysicalProfile {
  id: string;
  heightCm: number;
  weightKg: number;
  activityLevel: string;
  medicalConditions: string | null;
}

interface CoreProfileAggregate {
  user: CoreUserProfile;
  physicalProfile: CorePhysicalProfile | null;
  objectives: ObjectiveResponseDto[];
  onboardingCompleted: boolean;
}

@Injectable()
export class ProfileService {
  constructor(private readonly http: HttpService) {}

  async getProfile(userId: string): Promise<ProfileViewResponseDto> {
    const data = await this.callCore<CoreProfileAggregate>(() =>
      this.http.get<CoreProfileAggregate>(`/internal/users/${encodeURIComponent(userId)}/profile`),
    );
    return this.composeView(data);
  }

  async completeOnboarding(userId: string, dto: OnboardingDto): Promise<ProfileViewResponseDto> {
    this.validateBirthDateRange(dto.personal.birthDate);
    this.validateDeadlineNotPast(dto.objective.deadline);

    const data = await this.callCore<CoreProfileAggregate>(() =>
      this.http.put<CoreProfileAggregate>(
        `/internal/users/${encodeURIComponent(userId)}/onboarding`,
        dto,
      ),
    );
    return this.composeView(data);
  }

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<ProfileViewResponseDto> {
    if (!dto.personal && !dto.physical) {
      throw new BadRequestException('Debes enviar datos personales o de perfil físico para actualizar');
    }
    if (dto.personal?.birthDate) {
      this.validateBirthDateRange(dto.personal.birthDate);
    }

    const data = await this.callCore<CoreProfileAggregate>(() =>
      this.http.patch<CoreProfileAggregate>(
        `/internal/users/${encodeURIComponent(userId)}/profile`,
        dto,
      ),
    );
    return this.composeView(data);
  }

  async listObjectives(userId: string): Promise<ObjectiveResponseDto[]> {
    return this.callCore<ObjectiveResponseDto[]>(() =>
      this.http.get<ObjectiveResponseDto[]>(
        `/internal/users/${encodeURIComponent(userId)}/objectives`,
      ),
    );
  }

  async createObjective(userId: string, dto: ObjectiveDto): Promise<ObjectiveResponseDto> {
    this.validateDeadlineNotPast(dto.deadline);
    return this.callCore<ObjectiveResponseDto>(() =>
      this.http.post<ObjectiveResponseDto>(
        `/internal/users/${encodeURIComponent(userId)}/objectives`,
        dto,
      ),
    );
  }

  async updateObjective(
    userId: string,
    objectiveId: string,
    dto: ObjectiveDto,
  ): Promise<ObjectiveResponseDto> {
    this.validateDeadlineNotPast(dto.deadline);
    return this.callCore<ObjectiveResponseDto>(() =>
      this.http.put<ObjectiveResponseDto>(
        `/internal/users/${encodeURIComponent(userId)}/objectives/${encodeURIComponent(objectiveId)}`,
        dto,
      ),
    );
  }

  async deleteObjective(userId: string, objectiveId: string): Promise<void> {
    await this.callCore<void>(() =>
      this.http.delete<void>(
        `/internal/users/${encodeURIComponent(userId)}/objectives/${encodeURIComponent(objectiveId)}`,
      ),
    );
  }

  private composeView(core: CoreProfileAggregate): ProfileViewResponseDto {
    return {
      user: {
        ...core.user,
        age: this.computeAge(core.user.birthDate),
      },
      physicalProfile: core.physicalProfile
        ? {
            ...core.physicalProfile,
            bmi: this.computeBmi(core.physicalProfile.weightKg, core.physicalProfile.heightCm),
          }
        : null,
      objectives: core.objectives,
      onboardingCompleted: core.onboardingCompleted,
      sensitiveDataNotice: SENSITIVE_DATA_NOTICE,
    };
  }

  private computeAge(birthDateIso: string | null): number | null {
    if (!birthDateIso) return null;
    const parts = birthDateIso.split('-').map(Number);
    if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
    const [year, month, day] = parts;
    const today = new Date();
    let age = today.getFullYear() - year;
    const monthDiff = today.getMonth() + 1 - month;
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < day)) {
      age -= 1;
    }
    return age >= 0 ? age : null;
  }

  private computeBmi(weightKg: number, heightCm: number): number | null {
    if (!weightKg || !heightCm || heightCm <= 0) return null;
    const meters = heightCm / 100;
    return Math.round((weightKg / (meters * meters)) * 100) / 100;
  }

  private validateBirthDateRange(birthDateIso: string): void {
    const date = new Date(`${birthDateIso}T00:00:00Z`);
    const today = new Date();
    const todayUtc = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
    if (Number.isNaN(date.getTime()) || date > todayUtc) {
      throw new BadRequestException('La fecha de nacimiento no puede ser futura');
    }
    const age = this.computeAge(birthDateIso);
    if (age === null || age < 13 || age > 120) {
      throw new BadRequestException('La edad debe estar entre 13 y 120 años');
    }
  }

  private validateDeadlineNotPast(deadlineIso?: string | null): void {
    if (!deadlineIso) return;
    const deadline = new Date(`${deadlineIso}T00:00:00Z`);
    const today = new Date();
    const todayUtc = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
    if (Number.isNaN(deadline.getTime()) || deadline < todayUtc) {
      throw new BadRequestException('La fecha límite del objetivo no puede estar en el pasado');
    }
  }

  private async callCore<T>(request: () => ReturnType<HttpService['get']>): Promise<T> {
    try {
      const response = await firstValueFrom(request());
      return response.data as T;
    } catch (error) {
      if (isAxiosError(error)) {
        const status = error.response?.status ?? 0;
        const coreMessage =
          typeof error.response?.data === 'object' && error.response?.data !== null && 'message' in error.response.data
            ? String((error.response.data as { message?: unknown }).message ?? '')
            : '';

        if (status === 400 || status === 403 || status === 404 || status === 409) {
          throw new HttpException(coreMessage || this.defaultMessage(status), status);
        }
      }
      throw new BadGatewayException('Servicio de perfil no disponible');
    }
  }

  private defaultMessage(status: number): string {
    switch (status) {
      case 400:
        return 'Datos de perfil inválidos';
      case 403:
        return 'No tienes permiso para acceder a este recurso';
      case 404:
        return 'Recurso de perfil no encontrado';
      case 409:
        return 'Conflicto al guardar el perfil';
      default:
        return 'Error al procesar el perfil';
    }
  }
}


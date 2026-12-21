import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export const PROFILE_LIMITS = {
  minAge: 13,
  maxAge: 120,
  minHeightCm: 40,
  maxHeightCm: 280,
  minWeightKg: 10,
  maxWeightKg: 500,
  maxTargetValue: 10000,
  maxMedicalConditionsChars: 2000,
} as const;

export function calculateAge(birthDateIso: string | null | undefined): number | null {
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
  return age;
}

export function calculateBmi(
  weightKg: number | null | undefined,
  heightCm: number | null | undefined,
): number | null {
  if (!weightKg || !heightCm || heightCm <= 0 || weightKg <= 0) return null;
  const meters = heightCm / 100;
  return Math.round((weightKg / (meters * meters)) * 100) / 100;
}

export function birthDateRangeValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = control.value as string | null | undefined;
    if (!raw) return null;

    const date = new Date(`${raw}T00:00:00Z`);
    if (Number.isNaN(date.getTime())) {
      return { invalidDate: 'Ingresa una fecha válida (YYYY-MM-DD).' };
    }

    const now = new Date();
    const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    if (date > todayUtc) {
      return { futureDate: 'La fecha de nacimiento no puede ser futura.' };
    }

    const age = calculateAge(raw);
    if (age === null || age < PROFILE_LIMITS.minAge || age > PROFILE_LIMITS.maxAge) {
      return {
        ageRange: `La edad debe estar entre ${PROFILE_LIMITS.minAge} y ${PROFILE_LIMITS.maxAge} años.`,
      };
    }

    return null;
  };
}

export function notPastDateValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = control.value as string | null | undefined;
    if (!raw) return null;

    const date = new Date(`${raw}T00:00:00Z`);
    if (Number.isNaN(date.getTime())) {
      return { invalidDate: 'Ingresa una fecha válida.' };
    }

    const now = new Date();
    const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    if (date < todayUtc) {
      return { pastDate: 'La fecha límite no puede estar en el pasado.' };
    }

    return null;
  };
}

export function optionalPositiveNumberValidator(max: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = control.value;
    if (raw === null || raw === undefined || raw === '') return null;
    const num = Number(raw);
    if (Number.isNaN(num) || num <= 0) {
      return { positiveNumber: 'El valor meta debe ser mayor que 0.' };
    }
    if (num > max) {
      return { maxTarget: `El valor meta no puede superar ${max}.` };
    }
    return null;
  };
}


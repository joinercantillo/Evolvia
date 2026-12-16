import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Edad mínima configurable. Ajustar cuando el producto la defina. */
export const MINIMUM_AGE = 13;

/** Contraseña segura: 8+ caracteres, minúscula, mayúscula y número. */
export function passwordStrengthValidator(control: AbstractControl): ValidationErrors | null {
  const value = String(control.value ?? '');
  if (!value) return null; // "required" ya cubre el vacío
  const errors: ValidationErrors = {};
  if (value.length < 8) errors['tooShort'] = true;
  if (!/[a-záéíóúñ]/.test(value)) errors['missingLower'] = true;
  if (!/[A-ZÁÉÍÓÚÑ]/.test(value)) errors['missingUpper'] = true;
  if (!/\d/.test(value)) errors['missingNumber'] = true;
  return Object.keys(errors).length ? errors : null;
}

/** Fortaleza visual 0-4 para la barra del registro. */
export function getPasswordScore(value: string): number {
  let score = 0;
  if (value.length >= 8) score++;
  if (/[a-záéíóúñ]/.test(value) && /[A-ZÁÉÍÓÚÑ]/.test(value)) score++;
  if (/\d/.test(value)) score++;
  if (value.length >= 12 && /[^A-Za-z0-9]/.test(value)) score++;
  return score;
}

/** Validador cruzado: la confirmación debe coincidir con la contraseña. */
export function passwordMatchValidator(passwordKey: string, confirmKey: string): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const password = group.get(passwordKey)?.value;
    const confirm = group.get(confirmKey)?.value;
    if (!confirm) return null;
    return password === confirm ? null : { passwordMismatch: true };
  };
}

/** Fecha de nacimiento válida y edad mínima cumplida. */
export function birthDateValidator(minAge = MINIMUM_AGE): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = String(control.value ?? '');
    if (!raw) return null;
    const birth = new Date(`${raw}T00:00:00`);
    if (Number.isNaN(birth.getTime())) return { invalidDate: true };
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (birth > today) return { futureDate: true };
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) age--;
    return age < minAge ? { minAge: { requiredAge: minAge, actualAge: age } } : null;
  };
}

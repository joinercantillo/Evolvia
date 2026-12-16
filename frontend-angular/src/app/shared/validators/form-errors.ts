import { AbstractControl } from '@angular/forms';

/**
 * Traduce los errores de un FormControl a mensajes legibles.
 * `messages` mapea errorKey -> texto. Solo avisa tras tocar el campo
 * (o al intentar enviar), para no gritar antes de escribir.
 */
export function fieldErrors(
  control: AbstractControl | null,
  messages: Record<string, string>,
  submitted = false,
): string[] {
  if (!control || !control.errors) return [];
  if (!submitted && !control.touched && !control.dirty) return [];
  return Object.keys(control.errors)
    .filter((key) => messages[key])
    .map((key) => messages[key]);
}

import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import { extractUserFriendlyError } from './http-error.util';

describe('http-error.util', () => {
  it('nunca expone HttpErrorResponse.message crudo cuando el servidor falla sin body JSON', () => {
    const raw = new HttpErrorResponse({
      status: 500,
      statusText: 'Internal Server Error',
      url: 'http://localhost:3000/api/v1/programs',
    });

    const result = extractUserFriendlyError(raw, 'No pudimos cargar tus programas en este momento.');
    expect(result.message).toBe('No pudimos cargar tus programas en este momento.');
    expect(result.message).not.toContain('Http failure response');
  });

  it('conserva el mensaje controlado devuelto por el servidor', () => {
    const controlled = new HttpErrorResponse({
      status: 400,
      error: { message: 'La fecha no puede ser futura.' },
    });

    const result = extractUserFriendlyError(controlled, 'Error genérico.');
    expect(result.message).toBe('La fecha no puede ser futura.');
  });

  it('prioriza mensajes personalizados por código HTTP', () => {
    const offline = new HttpErrorResponse({ status: 0 });
    const result = extractUserFriendlyError(offline, 'Error genérico.', {
      0: 'Sin conexión en este momento.',
    });
    expect(result.message).toBe('Sin conexión en este momento.');
  });
});

import { HttpErrorResponse } from '@angular/common/http';

const TECHNICAL_HTTP_PATTERN = /^Http failure response for\b|^Unknown Error$/i;

export function extractUserFriendlyError(
  error: unknown,
  fallbackMessage: string,
  statusMessages?: Partial<Record<number, string>>,
): Error {
  if (error instanceof HttpErrorResponse) {
    const statusOverride = statusMessages?.[error.status];
    if (statusOverride) {
      return new Error(statusOverride);
    }

    if (error.status === 0) {
      return new Error('No pudimos conectarnos en este momento. Verifica tu conexión e inténtalo de nuevo.');
    }

    const body = error.error;
    if (typeof body === 'object' && body !== null && 'message' in body) {
      const rawMessage = (body as { message: unknown }).message;
      const candidate = Array.isArray(rawMessage)
        ? rawMessage.filter(Boolean).map(String).join('. ')
        : typeof rawMessage === 'string'
          ? rawMessage.trim()
          : '';

      if (candidate && !TECHNICAL_HTTP_PATTERN.test(candidate)) {
        return new Error(candidate);
      }
    }

    return new Error(fallbackMessage);
  }

  return new Error(fallbackMessage);
}

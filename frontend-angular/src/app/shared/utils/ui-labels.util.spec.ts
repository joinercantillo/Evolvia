import { describe, expect, it } from 'vitest';
import {
  formatConsentDescription,
  formatFriendlyDate,
  formatProposalField,
  formatUiLabel,
} from './ui-labels.util';

describe('ui-labels.util', () => {
  it('traduce enums en mayúsculas y snake_case a etiquetas amigables en español', () => {
    expect(formatUiLabel('PENDIENTE_VALIDACION', 'status')).toBe('Pendiente de revisión');
    expect(formatUiLabel('MANUAL', 'origin')).toBe('Creado por ti');
    expect(formatUiLabel('IA', 'origin')).toBe('Creado con IA');
    expect(formatUiLabel('ATLETA', 'role')).toBe('Atleta');
    expect(formatUiLabel('LEVE', 'severity')).toBe('Leve');
    expect(formatUiLabel('CASA_SIN_EQUIPO', 'environment')).toBe('Casa sin equipo');
    expect(formatUiLabel('AVISO_PRIVACIDAD', 'consentScope')).toBe('Aviso de privacidad');
    expect(formatUiLabel('PENDING_DELIVERY', 'deliveryStatus')).toBe('Enviando aviso');
    expect(formatUiLabel('NEEDS_CLARIFICATION', 'proposalStatus')).toBe('Requiere aclaración');
    expect(formatUiLabel('PERDER_GRASA', 'objectiveType')).toBe('Pérdida de grasa');
  });

  it('humaniza códigos desconocidos en UPPER_SNAKE_CASE sin gritar en mayúsculas', () => {
    expect(formatUiLabel('NUEVO_ESTADO_CUSTOM')).toBe('Nuevo estado custom');
    expect(formatUiLabel('Texto ya amigable')).toBe('Texto ya amigable');
    expect(formatUiLabel(null)).toBe('—');
  });

  it('mapea entidad.atributo de propuestas IA a nombres humanos', () => {
    expect(formatProposalField('perfil_fisico', 'peso_kg')).toBe('Peso actual (kg)');
    expect(formatProposalField('perfil_fisico', 'estatura_cm')).toBe('Estatura (cm)');
    expect(formatProposalField('limitacion_fisica', 'zona_cuerpo')).toBe('Zona con molestia o lesión');
    expect(formatProposalField('otra_entidad', 'campo_extra')).toBe('Campo extra');
  });

  it('devuelve descripciones legibles para alcances de consentimiento', () => {
    expect(formatConsentDescription('IA_EXTERNA')).toContain('Asistente IA');
  });

  it('formatea fechas ISO y YYYY-MM-DD sin mostrar la T ni Z crudas', () => {
    const isoFormatted = formatFriendlyDate('2026-12-28T15:04:05Z');
    expect(isoFormatted).not.toContain('T');
    expect(isoFormatted).not.toContain('Z');
    expect(formatFriendlyDate('2026-12-28', false)).toContain('2026');
  });
});

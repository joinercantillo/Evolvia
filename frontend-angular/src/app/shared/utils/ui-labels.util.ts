export type UiLabelCategory =
  | 'role'
  | 'status'
  | 'origin'
  | 'severity'
  | 'objectiveType'
  | 'environment'
  | 'equipment'
  | 'difficulty'
  | 'muscleGroup'
  | 'consentScope'
  | 'proposalStatus'
  | 'deliveryStatus'
  | 'generic';

const ROLE_LABELS: Record<string, string> = {
  ATLETA: 'Atleta',
  ENTRENADOR: 'Entrenador',
  ADMIN: 'Administrador',
};

const STATUS_LABELS: Record<string, string> = {
  ACTIVO: 'Activo',
  ACTIVA: 'Activa',
  PAUSADO: 'Pausado',
  COMPLETADO: 'Completado',
  COMPLETADA: 'Completada',
  CANCELADO: 'Cancelado',
  CANCELADA: 'Cancelada',
  RESUELTA: 'Resuelta',
  BORRADOR: 'Borrador',
  PENDIENTE_VALIDACION: 'Pendiente de revisión',
  APROBADO: 'Aprobado',
  APROBADA: 'Aprobada',
  RECHAZADO: 'Rechazado',
  RECHAZADA: 'Rechazada',
  ARCHIVADO: 'Archivado',
  PROGRAMADA: 'Programada',
  EN_PROGRESO: 'En curso',
  EN_PROCESO: 'En proceso',
  PENDIENTE: 'Pendiente',
  ACEPTADO: 'Aceptado',
  REVOCADO: 'Revocado',
  FALLIDA: 'No completada',
  'SIN REGISTRO': 'Sin configurar',
  SIN_REGISTRO: 'Sin configurar',
  OPEN: 'Abierto',
  RESOLVED: 'Resuelto',
  ACKNOWLEDGED: 'Atendido',
};

const ORIGIN_LABELS: Record<string, string> = {
  IA: 'Creado con IA',
  MANUAL: 'Creado por ti',
};

const SEVERITY_LABELS: Record<string, string> = {
  LEVE: 'Leve',
  MODERADA: 'Moderada',
  SEVERA: 'Severa',
};

const OBJECTIVE_TYPE_LABELS: Record<string, string> = {
  PERDER_GRASA: 'Pérdida de grasa',
  PERDIDA_GRASA: 'Pérdida de grasa',
  GANAR_MASA: 'Ganar masa muscular',
  GANAR_FUERZA: 'Ganar fuerza',
  MEJORAR_RESISTENCIA: 'Mejorar resistencia',
  OTRO: 'Otro objetivo',
};

const ENVIRONMENT_LABELS: Record<string, string> = {
  CASA_SIN_EQUIPO: 'Casa sin equipo',
  CASA_CON_EQUIPO: 'Casa con equipo',
  GIMNASIO: 'Gimnasio',
};

const EQUIPMENT_LABELS: Record<string, string> = {
  SIN_EQUIPO: 'Sin equipo',
  BANDA_ELASTICA: 'Banda elástica',
  MANCUERNAS: 'Mancuernas',
  BARRA: 'Barra',
  MAQUINA: 'Máquina',
  KETTLEBELL: 'Pesa rusa',
  COLCHONETA: 'Colchoneta',
};

const DIFFICULTY_LABELS: Record<string, string> = {
  PRINCIPIANTE: 'Principiante',
  INTERMEDIO: 'Intermedio',
  AVANZADO: 'Avanzado',
};

const MUSCLE_GROUP_LABELS: Record<string, string> = {
  TREN_INFERIOR: 'Tren inferior',
  TREN_SUPERIOR: 'Tren superior',
  CUERPO_COMPLETO: 'Cuerpo completo',
  PIERNAS: 'Piernas',
  PIERNA: 'Piernas',
  ESPALDA: 'Espalda',
  PECHO: 'Pecho',
  HOMBROS: 'Hombros',
  BRAZOS: 'Brazos',
  ABDOMEN: 'Abdomen',
  CORE: 'Zona media',
  GLUTEOS: 'Glúteos',
  CARDIO: 'Cardio',
  MOVILIDAD: 'Movilidad',
};

const CONSENT_SCOPE_LABELS: Record<string, string> = {
  AVISO_PRIVACIDAD: 'Aviso de privacidad',
  DATOS_SENSIBLES: 'Datos de salud y medidas corporales',
  IA_EXTERNA: 'Funciones con Inteligencia Artificial',
};

export const CONSENT_SCOPE_DESCRIPTIONS: Record<string, string> = {
  AVISO_PRIVACIDAD: 'Autoriza el uso básico de tu cuenta y el resguardo seguro de tu información personal.',
  DATOS_SENSIBLES: 'Permite usar tus medidas y condiciones físicas para adaptar los ejercicios de forma segura.',
  IA_EXTERNA: 'Habilita el Asistente IA para sugerirte planes y ayudarte a actualizar tu perfil.',
};

const PROPOSAL_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Por revisar',
  CONFIRMED: 'Confirmado',
  REJECTED: 'Descartado',
  NEEDS_CLARIFICATION: 'Requiere aclaración',
};

const DELIVERY_STATUS_LABELS: Record<string, string> = {
  PENDING_DELIVERY: 'Enviando aviso',
  SENT: 'Aviso enviado',
  DELIVERED: 'Recibido',
  ACKNOWLEDGED: 'En atención',
};

const ENTITY_ATTRIBUTE_LABELS: Record<string, string> = {
  'usuario.nombre': 'Nombre completo',
  'usuario.fecha_nacimiento': 'Fecha de nacimiento',
  'usuario.genero': 'Género',
  'perfil_fisico.estatura_cm': 'Estatura (cm)',
  'perfil_fisico.peso_kg': 'Peso actual (kg)',
  'perfil_fisico.nivel_actividad': 'Nivel de actividad',
  'perfil_fisico.condiciones_medicas': 'Condiciones médicas',
  'objetivo.tipo': 'Objetivo principal',
  'objetivo.valor_meta': 'Valor meta',
  'objetivo.fecha_limite': 'Fecha límite',
  'limitacion.zona_cuerpo': 'Zona con molestia o lesión',
  'limitacion.severidad': 'Nivel de molestia',
  'limitacion.descripcion': 'Detalle de la molestia',
  'limitacion_fisica.zona_cuerpo': 'Zona con molestia o lesión',
  'limitacion_fisica.severidad': 'Nivel de molestia',
  'limitacion_fisica.descripcion': 'Detalle de la molestia',
  'medicion_antropometrica.peso_kg': 'Peso corporal (kg)',
  'medicion_antropometrica.porcentaje_grasa': 'Porcentaje de grasa (%)',
  'medicion_antropometrica.circunferencia_cintura_cm': 'Cintura (cm)',
  'medicion_antropometrica.circunferencia_cadera_cm': 'Cadera (cm)',
};

const CATEGORY_MAPS: Record<Exclude<UiLabelCategory, 'generic'>, Record<string, string>> = {
  role: ROLE_LABELS,
  status: STATUS_LABELS,
  origin: ORIGIN_LABELS,
  severity: SEVERITY_LABELS,
  objectiveType: OBJECTIVE_TYPE_LABELS,
  environment: ENVIRONMENT_LABELS,
  equipment: EQUIPMENT_LABELS,
  difficulty: DIFFICULTY_LABELS,
  muscleGroup: MUSCLE_GROUP_LABELS,
  consentScope: CONSENT_SCOPE_LABELS,
  proposalStatus: PROPOSAL_STATUS_LABELS,
  deliveryStatus: DELIVERY_STATUS_LABELS,
};

const ALL_KNOWN_LABELS: Record<string, string> = {
  ...ROLE_LABELS,
  ...STATUS_LABELS,
  ...ORIGIN_LABELS,
  ...SEVERITY_LABELS,
  ...OBJECTIVE_TYPE_LABELS,
  ...ENVIRONMENT_LABELS,
  ...EQUIPMENT_LABELS,
  ...DIFFICULTY_LABELS,
  ...MUSCLE_GROUP_LABELS,
  ...CONSENT_SCOPE_LABELS,
  ...PROPOSAL_STATUS_LABELS,
  ...DELIVERY_STATUS_LABELS,
};

export function humanizeCode(raw: string): string {
  const cleaned = raw.replace(/_/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  if (!cleaned) return '';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function formatUiLabel(
  value: string | null | undefined,
  category: UiLabelCategory = 'generic',
): string {
  if (!value || !value.trim()) {
    return '—';
  }
  const trimmed = value.trim();
  const upper = trimmed.toUpperCase();

  if (category !== 'generic') {
    const map = CATEGORY_MAPS[category];
    if (map[upper]) return map[upper];
    if (map[trimmed]) return map[trimmed];
  }

  if (ALL_KNOWN_LABELS[upper]) {
    return ALL_KNOWN_LABELS[upper];
  }

  // Si ya viene escrito en texto natural (minúsculas o capitalizado normal, sin guiones bajos), conservarlo.
  if (!trimmed.includes('_') && trimmed !== upper) {
    return trimmed;
  }

  return humanizeCode(trimmed);
}

export function formatProposalField(entity: string | null | undefined, attribute: string | null | undefined): string {
  const e = (entity ?? '').trim().toLowerCase();
  const a = (attribute ?? '').trim().toLowerCase();
  const key = e && a ? `${e}.${a}` : a || e;
  if (!key) return 'Dato del perfil';
  if (ENTITY_ATTRIBUTE_LABELS[key]) {
    return ENTITY_ATTRIBUTE_LABELS[key];
  }
  return humanizeCode(a || e);
}

export function formatConsentDescription(scope: string): string {
  return CONSENT_SCOPE_DESCRIPTIONS[scope.toUpperCase()] ?? 'Permiso de configuración de tu cuenta.';
}

export function formatFriendlyDate(value: string | null | undefined, includeTime = true): string {
  if (!value || !value.trim()) {
    return '—';
  }
  const trimmed = value.trim();

  // Fecha pura YYYY-MM-DD: evitar desfase de zona horaria
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [year, month, day] = trimmed.split('-').map(Number);
    const localDate = new Date(year, month - 1, day);
    if (!Number.isNaN(localDate.getTime())) {
      return new Intl.DateTimeFormat('es-CO', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(localDate);
    }
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return trimmed;
  }

  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(includeTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  }).format(parsed);
}

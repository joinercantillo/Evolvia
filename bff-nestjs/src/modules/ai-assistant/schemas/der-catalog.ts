/**
 * Catalogo DER para HU-014.
 *
 * Fuente de verdad: core-springboot/src/main/resources/db/migration/V1__init_schema.sql
 * (migracion SQL del repositorio, no suposiciones ni ejemplos recordados).
 *
 * Solo se incluyen las entidades y atributos del alcance de HU-014:
 * USUARIO, PERFIL_FISICO, OBJETIVO, MEDICION_ANTROPOMETRICA, LIMITACION,
 * REGISTRO_PROGRESO (unicamente cuando el flujo lo solicita).
 *
 * Campos del sistema (id, usuario_id, rol, email, password_hash, fecha_registro,
 * activo, estado, fecha_reporte, medicion_id) NO son proposables por el asistente:
 * son asignados por Core o por la autenticacion (HU-004).
 *
 * Disponibilidad y equipamiento NO tienen entidad persistible en el DER; se
 * tratan como contexto de conversación y nunca se envian al Core como columnas.
 */

export type DerEntity =
  | 'USUARIO'
  | 'PERFIL_FISICO'
  | 'OBJETIVO'
  | 'MEDICION_ANTROPOMETRICA'
  | 'LIMITACION'
  | 'REGISTRO_PROGRESO';

export const DER_ENTITIES: DerEntity[] = [
  'USUARIO',
  'PERFIL_FISICO',
  'OBJETIVO',
  'MEDICION_ANTROPOMETRICA',
  'LIMITACION',
  'REGISTRO_PROGRESO',
];

export type DerDataType = 'string' | 'number' | 'date' | 'boolean';

export interface DerAttribute {
  readonly entity: DerEntity;
  /** Nombre real de columna en PostgreSQL. */
  readonly attribute: string;
  readonly dataType: DerDataType;
  readonly nullable: boolean;
  readonly min?: number;
  readonly max?: number;
  readonly minLength?: number;
  readonly maxLength?: number;
  readonly enum?: readonly string[];
  readonly constraints?: readonly string[];    // restricciones CHECK de la migracion
  readonly domainRules?: readonly string[];   // reglas de dominio verificables por el BFF
  readonly systemSet?: boolean;               // asignado por Core, no extraido por el asistente
  readonly persistable: true;
}

interface DerAttributeInput {
  entity: DerEntity;
  attribute: string;
  dataType: DerDataType;
  nullable?: boolean;
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  enum?: readonly string[];
  constraints?: readonly string[];
  domainRules?: readonly string[];
  systemSet?: boolean;
}

function attr(input: DerAttributeInput): DerAttribute {
  return {
    ...input,
    nullable: input.nullable ?? true,
    persistable: true,
    systemSet: input.systemSet ?? false,
  };
}

export const DER_CATALOG: Record<string, DerAttribute> = {
  // ---------------- USUARIO ----------------
  'USUARIO.nombre': attr({
    entity: 'USUARIO',
    attribute: 'nombre',
    dataType: 'string',
    nullable: false,
    maxLength: 150,
    domainRules: ['Nombre del usuario declarado por el propio usuario.'],
  }),
  'USUARIO.fecha_nacimiento': attr({
    entity: 'USUARIO',
    attribute: 'fecha_nacimiento',
    dataType: 'date',
    domainRules: ['Fecha no futura.', 'Formato ISO YYYY-MM-DD.'],
  }),
  'USUARIO.genero': attr({
    entity: 'USUARIO',
    attribute: 'genero',
    dataType: 'string',
    maxLength: 50,
  }),
  // ---------------- PERFIL_FISICO ----------------
  'PERFIL_FISICO.estatura_cm': attr({
    entity: 'PERFIL_FISICO',
    attribute: 'estatura_cm',
    dataType: 'number',
    min: 0,
    constraints: ['estatura_cm IS NULL OR estatura_cm > 0'],
    domainRules: ['Si se declara, debe ser mayor a cero.'],
  }),
  'PERFIL_FISICO.peso_kg': attr({
    entity: 'PERFIL_FISICO',
    attribute: 'peso_kg',
    dataType: 'number',
    min: 0,
    constraints: ['peso_kg IS NULL OR peso_kg > 0'],
    domainRules: ['Si se declara, debe ser mayor a cero.'],
  }),
  'PERFIL_FISICO.nivel_actividad': attr({
    entity: 'PERFIL_FISICO',
    attribute: 'nivel_actividad',
    dataType: 'string',
    maxLength: 100,
  }),
  'PERFIL_FISICO.condiciones_medicas': attr({
    entity: 'PERFIL_FISICO',
    attribute: 'condiciones_medicas',
    dataType: 'string',
  }),
  // ---------------- OBJETIVO ----------------
  'OBJETIVO.tipo': attr({
    entity: 'OBJETIVO',
    attribute: 'tipo',
    dataType: 'string',
    nullable: false,
    maxLength: 100,
    domainRules: ['Tipo de objetivo declarado (ej. perder peso, ganar masa, mejorar resistencia).'],
  }),
  'OBJETIVO.valor_meta': attr({
    entity: 'OBJETIVO',
    attribute: 'valor_meta',
    dataType: 'number',
    domainRules: ['Valor numerico de la meta.'],
  }),
  'OBJETIVO.fecha_limite': attr({
    entity: 'OBJETIVO',
    attribute: 'fecha_limite',
    dataType: 'date',
    domainRules: ['Fecha limite en formato ISO YYYY-MM-DD.'],
  }),
  // ---------------- MEDICION_ANTROPOMETRICA ----------------
  'MEDICION_ANTROPOMETRICA.fecha': attr({
    entity: 'MEDICION_ANTROPOMETRICA',
    attribute: 'fecha',
    dataType: 'date',
    nullable: false,
    domainRules: ['Fecha de la medicion, formato ISO YYYY-MM-DD.'],
  }),
  'MEDICION_ANTROPOMETRICA.peso_kg': attr({
    entity: 'MEDICION_ANTROPOMETRICA',
    attribute: 'peso_kg',
    dataType: 'number',
    min: 0,
    constraints: ['peso_kg IS NULL OR peso_kg > 0'],
    domainRules: ['Si se declara, debe ser mayor a cero.'],
  }),
  'MEDICION_ANTROPOMETRICA.porcentaje_grasa': attr({
    entity: 'MEDICION_ANTROPOMETRICA',
    attribute: 'porcentaje_grasa',
    dataType: 'number',
    min: 0,
    max: 100,
    constraints: ['porcentaje_grasa IS NULL OR (porcentaje_grasa >= 0 AND porcentaje_grasa <= 100)'],
    domainRules: ['Porcentaje de grasa corporal entre 0 y 100.'],
  }),
  'MEDICION_ANTROPOMETRICA.circunferencia_cintura_cm': attr({
    entity: 'MEDICION_ANTROPOMETRICA',
    attribute: 'circunferencia_cintura_cm',
    dataType: 'number',
    min: 0,
    domainRules: ['Circunferencia en cm, mayor o igual a cero.'],
  }),
  'MEDICION_ANTROPOMETRICA.circunferencia_cadera_cm': attr({
    entity: 'MEDICION_ANTROPOMETRICA',
    attribute: 'circunferencia_cadera_cm',
    dataType: 'number',
    min: 0,
    domainRules: ['Circunferencia en cm, mayor o igual a cero.'],
  }),
  // ---------------- LIMITACION ----------------
  'LIMITACION.zona_corporal': attr({
    entity: 'LIMITACION',
    attribute: 'zona_corporal',
    dataType: 'string',
    nullable: false,
    maxLength: 100,
    domainRules: ['Zona corporal afectada declarada por el usuario.'],
  }),
  'LIMITACION.descripcion': attr({
    entity: 'LIMITACION',
    attribute: 'descripcion',
    dataType: 'string',
    domainRules: ['Descripcion de la limitacion o lesión.'],
  }),
  'LIMITACION.severidad': attr({
    entity: 'LIMITACION',
    attribute: 'severidad',
    dataType: 'string',
    nullable: false,
    maxLength: 50,
    domainRules: ['Severidad declarada (ej. leve, moderada, severa).'],
  }),
  // ---------------- REGISTRO_PROGRESO ----------------
  // Solo cuando el flujo lo solicita explícitamente.
  'REGISTRO_PROGRESO.indicador': attr({
    entity: 'REGISTRO_PROGRESO',
    attribute: 'indicador',
    dataType: 'string',
    nullable: false,
    maxLength: 100,
    domainRules: ['Indicador de progreso (ej. peso, cintura, rendimiento).'],
  }),
  'REGISTRO_PROGRESO.valor': attr({
    entity: 'REGISTRO_PROGRESO',
    attribute: 'valor',
    dataType: 'number',
    nullable: false,
    domainRules: ['Valor numerico del indicador.'],
  }),
  'REGISTRO_PROGRESO.fecha': attr({
    entity: 'REGISTRO_PROGRESO',
    attribute: 'fecha',
    dataType: 'date',
    nullable: false,
    domainRules: ['Fecha del registro, formato ISO YYYY-MM-DD.'],
  }),
};

export const DER_ATTRIBUTE_KEYS = Object.keys(DER_CATALOG);

/** Entidades que el flujo de progreso puede solicitar explicitamente. */
export const PROGRESS_ENTITIES: DerEntity[] = ['REGISTRO_PROGRESO'];

export function findDerAttribute(entity: DerEntity, attribute: string): DerAttribute | undefined {
  return DER_CATALOG[`${entity}.${attribute}`];
}

export function isKnownDerEntity(entity: unknown): entity is DerEntity {
  return typeof entity === 'string' && DER_ENTITIES.includes(entity as DerEntity);
}

export function isDerAttribute(entity: unknown, attribute: unknown): attribute is string {
  return (
    typeof entity === 'string' &&
    typeof attribute === 'string' &&
    isKnownDerEntity(entity) &&
    Object.prototype.hasOwnProperty.call(DER_CATALOG, `${entity}.${attribute}`)
  );
}

export interface DerValidationResult {
  readonly ok: boolean;
  readonly reason?: string;
}

/**
 * Valida que un valor propuesto cumpla el tipo, limites y restricciones del
 * atributo DER correspondiente. No garantiza veracidad del dato: la evidencia
 * textual solo indica el origen del dato, no que sea verdadero.
 */
/**
 * Evalua una restriccion tipo CHECK del DER contra un valor numerico ya no nulo.
 * Soporta la forma "<attr> IS NULL OR <expr>" (el prefijo IS NULL se descarta
 * porque el valor no es nulo) y expresiones con AND, usando operadores
 * >=, <=, >, <, ==, != sobre literales numericos.
 */
function evalConstraint(expr: string, value: number): boolean {
  let e = expr
    .replace(/^[^.]+\.\w+\s+IS\s+NULL\s+OR\s*/i, '')
    .replace(/^\((.*)\)$/, '$1')
    .trim();
  const terms = e.split(/\s+AND\s+/i);
  for (const term of terms) {
    const m = term.trim().match(/(\w+)\s*(>=|<=|>|<|==|!=)\s*(-?\d+(?:\.\d+)?)/);
    if (!m) continue;
    const op = m[2];
    const num = Number(m[3]);
    let pass: boolean;
    switch (op) {
      case '>=': pass = value >= num; break;
      case '<=': pass = value <= num; break;
      case '>': pass = value > num; break;
      case '<': pass = value < num; break;
      case '==': pass = value == num; break;
      case '!=': pass = value != num; break;
      default: pass = true;
    }
    if (!pass) return false;
  }
  return true;
}

export function validateDerAttributeValue(
  entity: DerEntity,
  attribute: string,
  value: unknown,
): DerValidationResult {
  const def = findDerAttribute(entity, attribute);
  if (!def) {
    return { ok: false, reason: `Atributo no permitido en el DER: ${entity}.${attribute}` };
  }

  if (value === null || value === undefined) {
    if (!def.nullable) {
      return { ok: false, reason: `El atributo ${entity}.${attribute} no acepta nulo.` };
    }
    return { ok: true };
  }

  switch (def.dataType) {
    case 'string':
      if (typeof value !== 'string') {
        return { ok: false, reason: `Se esperaba string en ${entity}.${attribute}.` };
      }
      if (def.maxLength !== undefined && value.length > def.maxLength) {
        return { ok: false, reason: `${entity}.${attribute} excede ${def.maxLength} caracteres.` };
      }
      if (def.minLength !== undefined && value.length < def.minLength) {
        return { ok: false, reason: `${entity}.${attribute} requiere al menos ${def.minLength} caracteres.` };
      }
      if (def.enum && !def.enum.includes(value)) {
        return { ok: false, reason: `Valor no permitido para ${entity}.${attribute}: ${value}` };
      }
      break;
    case 'number':
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        return { ok: false, reason: `Se esperaba numero finito en ${entity}.${attribute}.` };
      }
      if (def.min !== undefined && value < def.min) {
        return { ok: false, reason: `${entity}.${attribute} debe ser >= ${def.min}.` };
      }
      if (def.max !== undefined && value > def.max) {
        return { ok: false, reason: `${entity}.${attribute} debe ser <= ${def.max}.` };
      }
      if (def.constraints) {
        for (const c of def.constraints) {
          if (!evalConstraint(c, value)) {
            return { ok: false, reason: `${entity}.${attribute} no cumple la restriccion: ${c}` };
          }
        }
      }
      break;
    case 'date':
      if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return { ok: false, reason: `Se esperaba fecha ISO YYYY-MM-DD en ${entity}.${attribute}.` };
      }
      if (Number.isNaN(new Date(value + 'T00:00:00').getTime())) {
        return { ok: false, reason: `Fecha invalida en ${entity}.${attribute}.` };
      }
      break;
    case 'boolean':
      if (typeof value !== 'boolean') {
        return { ok: false, reason: `Se esperaba booleano en ${entity}.${attribute}.` };
      }
      break;
  }
  return { ok: true };
}

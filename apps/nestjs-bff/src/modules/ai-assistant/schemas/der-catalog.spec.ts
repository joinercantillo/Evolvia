import {
  DER_CATALOG,
  DER_ENTITIES,
  findDerAttribute,
  isDerAttribute,
  isKnownDerEntity,
  validateDerAttributeValue,
  DerEntity,
} from './der-catalog';

describe('HU-014 / catalogo DER', () => {
  it('exposes las entidades del alcance de HU-014', () => {
    expect(DER_ENTITIES).toEqual([
      'USUARIO',
      'PERFIL_FISICO',
      'OBJETIVO',
      'MEDICION_ANTROPOMETRICA',
      'LIMITACION',
      'REGISTRO_PROGRESO',
    ]);
  });

  it('usa nombres reales de columna de la migracion SQL (V1__init_schema.sql)', () => {
    expect(findDerAttribute('USUARIO', 'nombre')).toBeDefined();
    expect(findDerAttribute('PERFIL_FISICO', 'estatura_cm')).toBeDefined();
    expect(findDerAttribute('PERFIL_FISICO', 'peso_kg')).toBeDefined();
    expect(findDerAttribute('OBJETIVO', 'tipo')).toBeDefined();
    expect(findDerAttribute('MEDICION_ANTROPOMETRICA', 'porcentaje_grasa')).toBeDefined();
    expect(findDerAttribute('LIMITACION', 'zona_corporal')).toBeDefined();
    expect(findDerAttribute('REGISTRO_PROGRESO', 'valor')).toBeDefined();
  });

  it('rechaza atributos del sistema que no son proposables', () => {
    expect(isDerAttribute('USUARIO', 'rol')).toBe(false);
    expect(isDerAttribute('USUARIO', 'email')).toBe(false);
    expect(isDerAttribute('USUARIO', 'password_hash')).toBe(false);
    expect(isDerAttribute('USUARIO', 'id')).toBe(false);
    expect(isDerAttribute('PERFIL_FISICO', 'usuario_id')).toBe(false);
    expect(findDerAttribute('USUARIO', 'rol')).toBeUndefined();
    expect(findDerAttribute('PERFIL_FISICO', 'usuario_id')).toBeUndefined();
  });

  it('rechaza entidades desconocidas', () => {
    expect(isKnownDerEntity('NO_EXISTE')).toBe(false);
    expect(isDerAttribute('NO_EXISTE', 'atributo')).toBe(false);
    expect(findDerAttribute('NO_EXISTE' as DerEntity, 'x')).toBeUndefined();
  });

  it('valida valores correctos por atributo', () => {
    expect(validateDerAttributeValue('USUARIO', 'nombre', 'Juan').ok).toBe(true);
    expect(validateDerAttributeValue('USUARIO', 'fecha_nacimiento', '2000-01-31').ok).toBe(true);
    expect(validateDerAttributeValue('USUARIO', 'genero', 'masculino').ok).toBe(true);
    expect(validateDerAttributeValue('PERFIL_FISICO', 'estatura_cm', 170).ok).toBe(true);
    expect(validateDerAttributeValue('PERFIL_FISICO', 'peso_kg', 68).ok).toBe(true);
    expect(validateDerAttributeValue('MEDICION_ANTROPOMETRICA', 'porcentaje_grasa', 22.5).ok).toBe(true);
    expect(validateDerAttributeValue('OBJETIVO', 'valor_meta', 5).ok).toBe(true);
  });

  it('rechaza tipos incorrectos', () => {
    expect(validateDerAttributeValue('USUARIO', 'nombre', 123).ok).toBe(false);
    expect(validateDerAttributeValue('PERFIL_FISICO', 'estatura_cm', '170').ok).toBe(false);
    expect(validateDerAttributeValue('MEDICION_ANTROPOMETRICA', 'porcentaje_grasa', 'alta').ok).toBe(false);
    expect(validateDerAttributeValue('OBJETIVO', 'tipo', 5).ok).toBe(false);
  });

  it('rechaza valores fuera de rango y nulos no permitidos', () => {
    expect(validateDerAttributeValue('PERFIL_FISICO', 'estatura_cm', -5).ok).toBe(false);
    expect(validateDerAttributeValue('PERFIL_FISICO', 'estatura_cm', 0).ok).toBe(false);
    expect(validateDerAttributeValue('MEDICION_ANTROPOMETRICA', 'porcentaje_grasa', 101).ok).toBe(false);
    expect(validateDerAttributeValue('MEDICION_ANTROPOMETRICA', 'porcentaje_grasa', -1).ok).toBe(false);
    expect(validateDerAttributeValue('USUARIO', 'nombre', null).ok).toBe(false);
    expect(validateDerAttributeValue('USUARIO', 'nombre', undefined).ok).toBe(false);
    expect(validateDerAttributeValue('USUARIO', 'fecha_nacimiento', 'not-a-date').ok).toBe(false);
    expect(validateDerAttributeValue('USUARIO', 'fecha_nacimiento', '2000-13-01').ok).toBe(false);
  });

  it('limita la longitud de strings', () => {
    const largo = 'a'.repeat(151);
    expect(validateDerAttributeValue('USUARIO', 'nombre', largo).ok).toBe(false);
    expect(validateDerAttributeValue('USUARIO', 'nombre', 'a'.repeat(150)).ok).toBe(true);
  });

  it('acepta nulos solo en atributos nullable', () => {
    expect(validateDerAttributeValue('USUARIO', 'genero', null).ok).toBe(true);
    expect(validateDerAttributeValue('USUARIO', 'fecha_nacimiento', null).ok).toBe(true);
  });
});

/**
 * Modelos TEMPORALES de autenticación (NO son DTOs oficiales).
 *
 * El contrato OpenAPI del BFF NestJS aún no está publicado, así que estos
 * tipos describen solo lo que la interfaz necesita hoy. Cuando el contrato
 * exista, se ajustarán a sus esquemas exactos (nombres y formatos) y el
 * contrato pendiente deberá definir, como mínimo:
 * - endpoints de login/registro (rutas, métodos y códigos de respuesta),
 * - esquema de petición y de respuesta (usuario + estrategia de sesión),
 * - formato oficial de errores (400/401/403/404/409/429/500),
 * - estrategia de token: cookie httpOnly segura o Bearer (y su vigencia),
 * - endpoints de renovación/revocación si existen.
 * La contraseña solo viaja en la petición en memoria; nunca se almacena.
 */
export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
}

/** Datos que envía el formulario de registro. La contraseña solo viaja en memoria. */
export interface RegisterRequest {
  fullName: string;
  email: string;
  password: string;
  birthDate: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

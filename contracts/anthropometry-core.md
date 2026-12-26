# HU-006: Contrato de Mediciones Antropométricas y Evolución Corporal (BFF ↔ Core)

Alineado 100% con el DER oficial (`core-springboot/src/main/resources/db/migration/V1__init_schema.sql`), sin migraciones Flyway nuevas ni columnas no aprobadas:

- **`medicion_antropometrica`**: `id`, `usuario_id`, `fecha`, `peso_kg`, `porcentaje_grasa`, `circunferencia_cintura_cm`, `circunferencia_cadera_cm`.
  - Restricciones en BD: `chk_medicion_peso` (`peso_kg IS NULL OR peso_kg > 0`), `chk_medicion_grasa` (`porcentaje_grasa IS NULL OR (porcentaje_grasa >= 0 AND porcentaje_grasa <= 100)`).
  - Índice existente: `idx_medicion_usuario_fecha (usuario_id, fecha)`.
- **`registro_progreso`**: `id`, `usuario_id`, `medicion_id`, `fecha`, `indicador`, `valor`.
  - Índices existentes: `idx_registro_progreso_usuario_fecha (usuario_id, fecha)` e `idx_registro_progreso_medicion (medicion_id)`.

> **Regla crítica de integridad semántica (`null` vs `0`):** Un campo no registrado se representa y persiste siempre como `null` (`NULL` en PostgreSQL, `null` en JSON, punto ausente/discontinuo en gráficas). **Nunca** se convierte `null` en `0`, ni se generan filas en `registro_progreso` para campos `null`.

> **Regla de historial inmutable (append-only):** Cada registro crea una nueva fila en `medicion_antropometrica`. Nunca se sobrescriben mediciones históricas, incluso si se registran varias mediciones en la misma fecha.

---

## 1. Cabeceras internas obligatorias (BFF → Core)

Todas las peticiones hacia `/internal/...` en `core-springboot` requieren:

- `X-Internal-API-Key`: clave compartida entre BFF y Core (`401` si falta o es inválida).
- `X-Actor-User-Id`: ID numérico positivo del usuario autenticado extraído del JWT (`sub`) por el BFF (`400` si falta o es inválido).
- `X-Actor-Role`: rol del usuario autenticado (`ATLETA`, `ENTRENADOR` o `ADMIN`) extraído del JWT por el BFF (`400` si falta o es inválido).
- `X-Correlation-Id`: identificador de correlación propagado por el BFF para trazabilidad extremo a extremo (opcional en Core, siempre enviado por el BFF).

---

## 2. Endpoints internos del Core (`core-springboot`)

| Método y Ruta | Roles permitidos | Cuerpo / Query | Respuesta OK | Errores |
|---|---|---|---|---|
| `POST /internal/users/{userId}/measurements` | `ATLETA` (solo propio), `ADMIN` | `CreateMeasurementRequest` | `201` `MeasurementResponse` | `400`, `401`, `403`, `404` |
| `GET /internal/users/{userId}/measurements` | `ATLETA` (solo propio), `ENTRENADOR`, `ADMIN` | Query opcional: `from` (`YYYY-MM-DD`), `to` (`YYYY-MM-DD`) | `200` `MeasurementListResponse` | `400`, `401`, `403`, `404` |
| `GET /internal/users/{userId}/measurements/latest` | `ATLETA` (solo propio), `ENTRENADOR`, `ADMIN` | — | `200` `LatestMeasurementResponse` | `400`, `401`, `403`, `404` |
| `GET /internal/users/{userId}/measurements/progress` | `ATLETA` (solo propio), `ENTRENADOR`, `ADMIN` | Query opcional: `from`, `to`, `indicator` | `200` `ProgressRecordListResponse` | `400`, `401`, `403`, `404` |

### Control de acceso en Core

- **Escritura (`POST`)**: permitido únicamente para `ADMIN` o para `ATLETA` cuando `X-Actor-User-Id == userId`. Cualquier otro caso responde `403 Forbidden`.
- **Lectura (`GET`)**: permitido para `ADMIN`, `ENTRENADOR` o para `ATLETA` cuando `X-Actor-User-Id == userId`. Si un `ATLETA` intenta consultar otro `userId`, responde `403 Forbidden`.
- **Existencia del usuario**: tras validar autorización, el Core verifica que `userId` exista en `usuario`; si no existe responde `404 Not Found`.

---

## 3. Detalle de DTOs (Core y BFF)

### 3.1. Registrar medición (`POST /internal/users/{userId}/measurements`)

**Request (`CreateMeasurementRequest`)**
```json
{
  "date": "2026-12-20",
  "weightKg": 74.5,
  "bodyFatPercentage": 16.8,
  "waistCircumferenceCm": 81.2,
  "hipCircumferenceCm": 96.5
}
```
- Todos los campos numéricos son opcionales/anulables (`null`), pero **al menos uno** debe enviarse con valor no nulo.
- `date` es obligatoria en formato ISO `YYYY-MM-DD` y no puede ser futura respecto a la fecha actual del servidor.

**Response (`201 Created` — `MeasurementResponse`)**
```json
{
  "id": 42,
  "userId": 1,
  "date": "2026-12-20",
  "weightKg": 74.5,
  "bodyFatPercentage": 16.8,
  "waistCircumferenceCm": 81.2,
  "hipCircumferenceCm": 96.5,
  "waistToHipRatio": 0.84,
  "progressRecords": [
    { "id": 101, "measurementId": 42, "date": "2026-12-20", "indicator": "peso_kg", "value": 74.5 },
    { "id": 102, "measurementId": 42, "date": "2026-12-20", "indicator": "porcentaje_grasa", "value": 16.8 },
    { "id": 103, "measurementId": 42, "date": "2026-12-20", "indicator": "circunferencia_cintura_cm", "value": 81.2 },
    { "id": 104, "measurementId": 42, "date": "2026-12-20", "indicator": "circunferencia_cadera_cm", "value": 96.5 },
    { "id": 105, "measurementId": 42, "date": "2026-12-20", "indicator": "relacion_cintura_cadera", "value": 0.84 }
  ]
}
```

#### Ejemplo con campos parciales (`null` preservado)
Si se envía únicamente `weightKg: 74.0` y `bodyFatPercentage: 0.0` (cintura y cadera omitidas o `null`):
- En `medicion_antropometrica`: `peso_kg = 74.0`, `porcentaje_grasa = 0.0`, `circunferencia_cintura_cm = NULL`, `circunferencia_cadera_cm = NULL`.
- En `registro_progreso` (misma transacción `@Transactional`): se insertan **únicamente** `peso_kg = 74.0` y `porcentaje_grasa = 0.0`. No se insertan `circunferencia_cintura_cm`, `circunferencia_cadera_cm` ni `relacion_cintura_cadera`.
- En JSON: `waistCircumferenceCm: null`, `hipCircumferenceCm: null`, `waistToHipRatio: null`.

### 3.2. Consultar historial (`GET /internal/users/{userId}/measurements?from=&to=`)

- Ordenamiento determinista: `fecha ASC, id ASC` (cronológico ascendente para evolución y gráficas).
- Si `from` y `to` están presentes y `from > to`, responde `400 Bad Request`.
- El rango `[from, to]` es inclusivo en ambos extremos.

**Response (`200 OK` — `MeasurementListResponse`)**
```json
{
  "userId": 1,
  "from": "2026-11-01",
  "to": "2026-12-31",
  "count": 2,
  "items": [
    {
      "id": 41,
      "userId": 1,
      "date": "2026-11-15",
      "weightKg": 75.8,
      "bodyFatPercentage": null,
      "waistCircumferenceCm": 82.5,
      "hipCircumferenceCm": 97.0,
      "waistToHipRatio": 0.85,
      "progressRecords": []
    },
    {
      "id": 42,
      "userId": 1,
      "date": "2026-12-20",
      "weightKg": 74.5,
      "bodyFatPercentage": 16.8,
      "waistCircumferenceCm": 81.2,
      "hipCircumferenceCm": 96.5,
      "waistToHipRatio": 0.84,
      "progressRecords": []
    }
  ]
}
```
> Nota: En el listado histórico `progressRecords` puede devolverse vacío o poblado según necesidad; la serie detallada de `registro_progreso` está disponible en `/measurements/progress`.

### 3.3. Consultar medición más reciente (`GET /internal/users/{userId}/measurements/latest`)

- Selecciona el registro más reciente por `fecha DESC, id DESC`.
- Si el usuario existe pero aún no tiene mediciones, devuelve `200 OK` con `measurement: null` (evita falsos errores `404` en la interfaz cuando un atleta nuevo abre la vista).
- Si el usuario no existe, devuelve `404 Not Found`.

**Response (`200 OK` — `LatestMeasurementResponse`)**
```json
{
  "userId": 1,
  "measurement": {
    "id": 42,
    "userId": 1,
    "date": "2026-12-20",
    "weightKg": 74.5,
    "bodyFatPercentage": 16.8,
    "waistCircumferenceCm": 81.2,
    "hipCircumferenceCm": 96.5,
    "waistToHipRatio": 0.84,
    "progressRecords": [
      { "id": 101, "measurementId": 42, "date": "2026-12-20", "indicator": "peso_kg", "value": 74.5 }
    ]
  }
}
```

### 3.4. Consultar registros de progreso (`GET /internal/users/{userId}/measurements/progress`)

- Ordenamiento: `fecha ASC, id ASC`.
- `indicator` (opcional): uno de `peso_kg`, `porcentaje_grasa`, `circunferencia_cintura_cm`, `circunferencia_cadera_cm`, `relacion_cintura_cadera`. Si se envía un valor no reconocido, responde `400 Bad Request`.

**Response (`200 OK` — `ProgressRecordListResponse`)**
```json
{
  "userId": 1,
  "from": "2026-11-01",
  "to": "2026-12-31",
  "indicator": "peso_kg",
  "count": 2,
  "items": [
    { "id": 95, "measurementId": 41, "date": "2026-11-15", "indicator": "peso_kg", "value": 75.8 },
    { "id": 101, "measurementId": 42, "date": "2026-12-20", "indicator": "peso_kg", "value": 74.5 }
  ]
}
```

---

## 4. Endpoints públicos del BFF (`bff-nestjs`, prefijo `/api/v1`)

Todas las rutas requieren `Authorization: Bearer <accessToken>` (`JwtAuthGuard`) y verificación de rol (`RolesGuard`). El BFF propaga siempre `X-Internal-API-Key`, `X-Actor-User-Id`, `X-Actor-Role` y `X-Correlation-Id` hacia el Core.

| Endpoint público BFF | Guards / Roles BFF | Endpoint interno Core | Descripción |
|---|---|---|---|
| `POST /api/v1/measurements` | `JwtAuthGuard`, `RolesGuard(ATLETA, ADMIN)` | `POST /internal/users/{req.user.sub}/measurements` | Registrar nueva medición para el usuario autenticado |
| `GET /api/v1/measurements` | `JwtAuthGuard`, `RolesGuard(ATLETA, ENTRENADOR, ADMIN)` | `GET /internal/users/{req.user.sub}/measurements` | Listar historial cronológico propio (con filtros opcionales `from`, `to`) |
| `GET /api/v1/measurements/latest` | `JwtAuthGuard`, `RolesGuard(ATLETA, ENTRENADOR, ADMIN)` | `GET /internal/users/{req.user.sub}/measurements/latest` | Obtener la medición más reciente del usuario autenticado |
| `GET /api/v1/measurements/progress` | `JwtAuthGuard`, `RolesGuard(ATLETA, ENTRENADOR, ADMIN)` | `GET /internal/users/{req.user.sub}/measurements/progress` | Consultar serie histórica de `registro_progreso` del usuario autenticado |
| `GET /api/v1/users/:userId/measurements` | `JwtAuthGuard`, `RolesGuard(ATLETA, ENTRENADOR, ADMIN)` | `GET /internal/users/{userId}/measurements` | Consultar historial de un atleta específico (`403` si un `ATLETA` consulta otro `userId`) |
| `GET /api/v1/users/:userId/measurements/latest` | `JwtAuthGuard`, `RolesGuard(ATLETA, ENTRENADOR, ADMIN)` | `GET /internal/users/{userId}/measurements/latest` | Consultar última medición de un atleta específico (`403` si un `ATLETA` consulta otro `userId`) |
| `GET /api/v1/users/:userId/measurements/progress` | `JwtAuthGuard`, `RolesGuard(ATLETA, ENTRENADOR, ADMIN)` | `GET /internal/users/{userId}/measurements/progress` | Consultar progreso de un atleta específico (`403` si un `ATLETA` consulta otro `userId`) |

---

## 5. Reglas de validación y unidades (aplicadas en Angular, BFF y Core)

| Campo JSON | Columna DER | Unidad | Regla de validación |
|---|---|---|---|
| `date` | `medicion_antropometrica.fecha` | ISO `YYYY-MM-DD` | Obligatoria; fecha válida y no futura (`date <= hoy`) |
| `weightKg` | `medicion_antropometrica.peso_kg` | `kg` | Opcional (`null`); si se informa, número decimal finito en `[10.0, 500.0]` |
| `bodyFatPercentage` | `medicion_antropometrica.porcentaje_grasa` | `%` | Opcional (`null`); si se informa, número decimal finito en `[0.0, 100.0]` (permite `0` para distinguir dato `0` de `null`) |
| `waistCircumferenceCm` | `medicion_antropometrica.circunferencia_cintura_cm` | `cm` | Opcional (`null`); si se informa, número decimal finito en `[20.0, 300.0]` |
| `hipCircumferenceCm` | `medicion_antropometrica.circunferencia_cadera_cm` | `cm` | Opcional (`null`); si se informa, número decimal finito en `[20.0, 300.0]` |
| Regla compuesta | — | — | Al menos uno de `weightKg`, `bodyFatPercentage`, `waistCircumferenceCm`, `hipCircumferenceCm` debe ser no nulo |
| `from` / `to` | Query filtro | ISO `YYYY-MM-DD` | Opcionales; fechas válidas; si ambas existen, `from <= to` |

### Indicadores registrados en `registro_progreso` (transaccional)

Al persistir una `medicion_antropometrica`, dentro de la **misma transacción `@Transactional`** se insertan filas en `registro_progreso` vinculadas por `medicion_id` solo para los campos presentes (no `null`):

| `indicador` | Origen | Unidad | Condición de inserción |
|---|---|---|---|
| `peso_kg` | `medicion_antropometrica.peso_kg` | `kg` | `weightKg != null` |
| `porcentaje_grasa` | `medicion_antropometrica.porcentaje_grasa` | `%` | `bodyFatPercentage != null` |
| `circunferencia_cintura_cm` | `medicion_antropometrica.circunferencia_cintura_cm` | `cm` | `waistCircumferenceCm != null` |
| `circunferencia_cadera_cm` | `medicion_antropometrica.circunferencia_cadera_cm` | `cm` | `hipCircumferenceCm != null` |
| `relacion_cintura_cadera` | `waistCircumferenceCm / hipCircumferenceCm` (redondeado a 2 decimales, `HALF_UP`) | ratio | `waistCircumferenceCm != null && hipCircumferenceCm != null` |

---

## 6. Códigos de error y formato estándar

El Core devuelve el formato estándar de `RestExceptionHandler`:
```json
{
  "status": 400,
  "message": "Debes registrar al menos una medida antropométrica",
  "timestamp": "2026-12-25T18:55:00Z"
}
```

| Código HTTP | Escenario |
|---|---|
| `400 Bad Request` | Fecha futura o inválida, ninguna medida informada, valor fuera de rango, `from > to`, `indicator` desconocido, cabeceras de actor inválidas |
| `401 Unauthorized` | Token JWT ausente/inválido (BFF) o `X-Internal-API-Key` ausente/inválida (Core) |
| `403 Forbidden` | Un `ATLETA` intenta crear o consultar mediciones de otro `userId`, o un rol sin permiso intenta escribir |
| `404 Not Found` | El `userId` objetivo no existe en `usuario` |
| `502 Bad Gateway` | El Core no responde o falla la comunicación BFF → Core |

---

## 7. Extensibilidad futura del DER (medidas adicionales no aprobadas aún)

El DER actual **no incluye** columnas para circunferencias adicionales como pecho, brazo o muslo; por respeto estricto al esquema aprobado, esta versión no las implementa ni altera `V1__init_schema.sql`.

Si en una iteración futura el equipo aprueba incorporar nuevas medidas corporales:
1. **Migración Flyway (`V2__...` o siguiente versión disponible):** agregar columnas anulables en `medicion_antropometrica` (por ejemplo `circunferencia_pecho_cm DOUBLE PRECISION`, `circunferencia_brazo_cm DOUBLE PRECISION`, `circunferencia_muslo_cm DOUBLE PRECISION`) con sus respectivos `CHECK (... IS NULL OR ... > 0)`.
2. **Sin cambios en `registro_progreso`:** la tabla `registro_progreso` ya es extensible por diseño gracias a su par genérico `(indicador VARCHAR(100), valor DOUBLE PRECISION)`, por lo que bastaría registrar nuevos nombres de indicador (`circunferencia_pecho_cm`, etc.) en el enum/catálogo del dominio.
3. **Contrato compatible hacia atrás (additive change):** los nuevos campos se incorporarían como opcionales/anulables en `CreateMeasurementRequest` y `MeasurementResponse`, preservando la semántica `null` vs `0` sin romper clientes existentes.

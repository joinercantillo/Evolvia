# HU-019: Privacidad y seguridad (BFF -> Core)

Contrato interno de Core Spring Boot para consentimientos, exportación de datos y solicitudes de eliminación.

`CONSENTIMIENTO_ENTRENADOR` es independiente del consentimiento general del usuario. El consentimiento general aplica a los consentimientos versionados asociados a un usuario; el consentimiento de entrenador se gestiona para la identidad de entrenador y no se deriva ni reemplaza por los consentimientos generales del usuario.

---

## 1. Endpoints internos del Core (`core-springboot`)

Todas las peticiones requieren la cabecera `X-Internal-Api-Key`. Las operaciones sobre un usuario requieren que el `userId` corresponda al usuario autenticado propagado por el BFF desde el claim `sub` del JWT.

Las operaciones administrativas requieren además `X-Internal-User-Id` y `X-Internal-User-Role: ADMIN`.

| Método y ruta | Cuerpo | Respuesta OK | Errores |
|---|---|---|---|
| `GET /internal/v1/users/{userId}/consents` | — | `200` `ConsentResponse[]` | `400`, `401`, `404` |
| `POST /internal/v1/users/{userId}/consents` | `UpsertConsentRequest` | `201` o `200` `ConsentResponse` | `400`, `401`, `404`, `409` |
| `POST /internal/v1/users/{userId}/consents/{consentId}/revoke` | `RevokeConsentRequest` (opcional) | `200` `ConsentResponse` | `400`, `401`, `404` |
| `GET /internal/v1/trainers/{trainerId}/consent` | — | `200` `TrainerConsentResponse` | `400`, `401`, `404` |
| `PUT /internal/v1/trainers/{trainerId}/consent` | `TrainerConsentRequest` | `200` `TrainerConsentResponse` | `400`, `401`, `404`, `409` |
| `PATCH /internal/v1/trainers/{trainerId}/consent/review` | `TrainerConsentReviewRequest` | `200` `TrainerConsentResponse` | `400`, `401`, `403`, `404` |
| `GET /internal/v1/users/{userId}/export` | — | `200` `UserDataExportResponse` | `400`, `401`, `404` |
| `POST /internal/v1/users/{userId}/deletion-requests` | `DeletionRequestCreateRequest` (opcional) | `201` `DeletionRequestResponse` | `400`, `401`, `409` |
| `GET /internal/v1/users/{userId}/deletion-requests` | — | `200` `DeletionRequestResponse[]` | `400`, `401`, `404` |

### Consentimientos generales

#### `UpsertConsentRequest`
```json
{
  "version": "1.0",
  "scope": "AVISO_PRIVACIDAD",
  "status": "ACEPTADO",
  "effectiveDate": "2026-12-22",
  "source": "ONBOARDING"
}
```

- `version`: identificador de versión requerido, por ejemplo `1.0`.
- `scope`: requerido; valores iniciales admitidos: `AVISO_PRIVACIDAD`, `DATOS_SENSIBLES`, `IA_EXTERNA`.
- `status`: requerido; `ACEPTADO` o `REVOCADO`.
- `effectiveDate`: fecha efectiva requerida (`YYYY-MM-DD`).
- `source`: opcional, texto corto que identifica el origen de la acción.
- Registrar/actualizar la versión vigente y conservar el historial anterior. Si se identifica la misma combinación de alcance y versión, actualiza el registro vigente; si no, crea una nueva versión.
- `POST` devuelve `201` al crear y `200` al actualizar.

#### `ConsentResponse`
```json
{
  "id": "consent-301",
  "userId": "1",
  "version": "1.0",
  "scope": "AVISO_PRIVACIDAD",
  "status": "ACEPTADO",
  "effectiveDate": "2026-12-22",
  "recordedAt": "2026-12-22T12:25:21Z",
  "source": "ONBOARDING"
}
```

`GET /internal/v1/users/{userId}/consents` devuelve los consentimientos actuales por alcance. Puede incluir únicamente el registro vigente de cada combinación alcance-versión o el historial completo con un parámetro de paginación/filtro acordado; el contrato actual mantiene el historial trazable y permite al consumidor consultar el estado vigente.

#### Revocación opcional

`POST /internal/v1/users/{userId}/consents/{consentId}/revoke`

```json
{
  "effectiveDate": "2026-12-22",
  "reason": "El usuario retira su consentimiento"
}
```

`RevokeConsentRequest` es opcional. Si no se envía cuerpo, se usa la fecha actual y no se registra motivo. Revocar actualiza el estado a `REVOCADO` y conserva el registro anterior para trazabilidad.

### Consentimiento del entrenador (`CONSENTIMIENTO_ENTRENADOR`)

El registro de consentimiento del entrenador es independiente de los consentimientos generales del usuario descritos arriba.

#### `TrainerConsentRequest`
```json
{
  "entrenador_id": "trainer-10",
  "acepta_tratamiento_datos": true,
  "fecha_consentimiento": "2026-12-22",
  "url_certificado": "https://storage.evolvia.dev/certificados/trainer-10.pdf"
}
```

- `entrenador_id`: requerido; identificador único del entrenador.
- `acepta_tratamiento_datos`: requerido; booleano.
- `fecha_consentimiento`: requerida (`YYYY-MM-DD`) y coherente con la acción de registro.
- `url_certificado`: opcional o requerida según política acordada; URL HTTPS del certificado asociado.
- Al registrar o actualizar el consentimiento, `estado_revision` se crea o conserva según reglas internas, pero no puede establecerlo el propio entrenador en este endpoint.

#### `TrainerConsentResponse`
```json
{
  "entrenador_id": "trainer-10",
  "acepta_tratamiento_datos": true,
  "fecha_consentimiento": "2026-12-22",
  "url_certificado": "https://storage.evolvia.dev/certificados/trainer-10.pdf",
  "estado_revision": "PENDIENTE",
  "revision": null
}
```

Cuando existe una revisión:

```json
{
  "revision": {
    "revisado_por": "admin-7",
    "fecha_revision": "2026-12-23T10:15:00Z",
    "motivo": "Documentación verificada"
  }
}
```

- `estado_revision`: `PENDIENTE`, `APROBADO` o `RECHAZADO`.
- `entrenador_id` es único. `PUT` crea o actualiza el consentimiento del entrenador; un conflicto por otra entidad que use el identificador responde `409`.
- `GET` consulta el consentimiento del entrenador.

#### `TrainerConsentReviewRequest`

Solo usuarios con rol autorizado (`ADMIN`) pueden invocar:

```json
{
  "estado_revision": "APROBADO",
  "motivo": "Documentación verificada"
}
```

- `estado_revision`: requerido; `APROBADO` o `RECHAZADO`.
- `motivo`: opcional para aprobación y recomendado para rechazo.
- El Core registra trazabilidad con `revisado_por` obtenido de `X-Internal-User-Id`, `fecha_revision` actual y `motivo`.

### Exportación de datos

`GET /internal/v1/users/{userId}/export` devuelve `UserDataExportResponse`:

```json
{
  "userId": "1",
  "generatedAt": "2026-12-22T12:25:21Z",
  "profile": {},
  "measurements": [],
  "objectives": [],
  "sessions": []
}
```

- `profile`: estructura disponible del perfil actual.
- `measurements`: medidas disponibles en el modelo actual.
- `objectives`: objetivos disponibles en el modelo actual.
- `sessions`: sesiones disponibles en el modelo actual.
- Los campos pueden representarse con las respuestas agregadas existentes cuando las entidades no tengan todavía una estructura específica; no se debe inventar información.

### Solicitud de eliminación

#### `DeletionRequestCreateRequest`
```json
{
  "reason": "Deseo eliminar mi cuenta",
  "requestedAt": "2026-12-22T12:25:21Z"
}
```

`reason` y `requestedAt` son opcionales. Si no se informa `requestedAt`, el Core usa la fecha/hora del servidor.

#### `DeletionRequestResponse`
```json
{
  "id": "delete-501",
  "userId": "1",
  "status": "PENDIENTE",
  "requestedAt": "2026-12-22T12:25:21Z",
  "reason": "Deseo eliminar mi cuenta",
  "completedAt": null,
  "result": null,
  "actor": "1"
}
```

- Estados sugeridos: `PENDIENTE`, `EN_PROCESO`, `COMPLETADA`, `RECHAZADA`, `FALLIDA`.
- `result` contiene el resultado trazable disponible (por ejemplo, resumen técnico o motivo de rechazo/fallo).
- `actor` identifica quién originó o procesó la acción cuando esté disponible.
- `POST` crea una solicitud trazable y evita solicitudes duplicadas activas según reglas de negocio; ante duplicado responde `409`.
- `GET` devuelve el historial de solicitudes y su estado actual.

---

## 2. Reglas de seguridad, propiedad y consistencia

- Toda ruta requiere `X-Internal-Api-Key`; una clave inválida o ausente responde `401 Unauthorized`.
- El BFF propaga `userId` del claim `sub`; el Core rechaza operaciones que no correspondan al usuario autenticado o cuyo contexto interno no esté autorizado.
- Los endpoints de revisión requieren `X-Internal-User-Role: ADMIN` y trazabilidad de `X-Internal-User-Id`.
- Los datos sensibles no deben exponerse en logs, consultas sin autorización o respuestas de error.
- Las modificaciones de consentimiento y eliminación deben conservar historial trazable y no alterar registros históricos por borrado físico.
- Los errores siguen el formato general:

```json
{
  "error": "CODIGO_ERROR",
  "message": "Descripción legible",
  "details": {}
}
```

- Códigos HTTP esperados:
  - `400 Bad Request`: entrada inválida.
  - `401 Unauthorized`: API key o identidad interna inválida/ausente.
  - `403 Forbidden`: rol o propiedad insuficiente.
  - `404 Not Found`: usuario, consentimiento, entrenador o solicitud inexistente.
  - `409 Conflict`: versión/registro duplicado o solicitud activa duplicada.


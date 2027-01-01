# EvolvIA — Reglas del Repositorio para Agentes IA

## Arquitectura obligatoria
- Flujo estricto: `frontend-angular` → `bff-nestjs` (`/api/v1`) → `core-springboot` (`/internal`) → PostgreSQL.
- Angular **nunca** llama directamente a Spring Boot ni accede a la base de datos.
- NestJS BFF **nunca** usa ORM ni acceso directo a PostgreSQL.
- Seguridad clínica (*fail-closed*): el registro de limitaciones físicas, el filtro de seguridad de ejercicios y el protocolo de Dolor/Emergencia (`/emergencia`) nunca se bloquean.

## Regla obligatoria al tocar `frontend-angular/`
Si creas o editas cualquier archivo dentro de `frontend-angular/`, **DEBES leer y cumplir obligatoriamente [`frontend-angular/AGENTS.md`](frontend-angular/AGENTS.md)**.

Resumen de los 5 "NUNCA" en la interfaz de usuario:
1. **Nunca mostrar jerga técnica ni arquitectura:** prohibido escribir `Core`, `BFF`, `LLM`, `allowlist`, `endpoint`, `backend`, `WebSocket`, `Structured Outputs`, `Bypass de IA`, `persistir`, `null` o rutas `/api/v1/...` en textos visibles.
2. **Nunca mostrar tickets ni versiones internas:** prohibido mostrar `HU-011`, `HU-xxx`, `Reglas v1.0.0`, `Core v1.0.0` o nombres internos de modelos (`gemini-2.5-flash`).
3. **Nunca imprimir enums en `MAYUSCULAS` ni `snake_case` tipo BD:** prohibido renderizar directo `MANUAL`, `ATLETA`, `LEVE`, `ACTIVA`, `PENDIENTE_VALIDACION`, `AVISO_PRIVACIDAD`, `CASA_SIN_EQUIPO`, `PENDING_DELIVERY` o `tabla.columna` (`perfil_fisico.peso_kg`). Usar siempre etiquetas humanas en español (*Sentence case*).
4. **Nunca diseñar controles/opciones ilógicos ni acciones destructivas sin confirmación:** al crear un objetivo nuevo no ofrecer `Completado`/`Cancelado`; todo input numérico debe tener etiqueta visible y unidad; nunca pedir IDs numéricos de BD al usuario.
5. **Nunca exponer `HttpErrorResponse.message` crudo:** nunca mostrar `Http failure response for http://...` en pantalla.

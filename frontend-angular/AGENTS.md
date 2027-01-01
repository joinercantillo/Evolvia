# Reglas Obligatorias de UI/UX y Lenguaje Amigable — `frontend-angular`

Toda pantalla, etiqueta, botón, desplegable, mensaje de estado, tooltip y error visible en `frontend-angular/` está dirigido a **personas comunes sin conocimientos técnicos de software**.

Antes de entregar cualquier cambio en el frontend, aplica estrictamente estas reglas:

---

## 1. Palabras y patrones PROHIBIDOS en textos visibles al usuario

| Prohibido en pantalla | Usar en su lugar |
| :--- | :--- |
| `Core`, `core-springboot`, `BFF`, `Backend`, `LLM`, `Endpoint`, `WebSocket`, `/api/v1/...` | *(No mencionarlos)* — usar **tu perfil**, **tu plan** o **EvolvIA** |
| `HU-011`, `HU-xxx`, `Reglas v1.0.0`, `Core v1.0.0`, `Modelo: gemini-...` | *(Omitir por completo)* |
| `Allowlist`, `Allowlist determinista`, `Motor determinista` | **Ejercicios seguros para ti** / **Filtro de seguridad** |
| `Structured Outputs`, `Postvalidación`, `IA Insight` | **Sugerencias personalizadas y seguras** / **Nota del asistente** |
| `Bypass de IA`, `Flujo`, `Protocolo conservador` | **Atención inmediata y segura** |
| `Onboarding` | **Configuración inicial** / **Primeros pasos** |
| `Antropométrico`, `Antropometría`, `Biometría` | **Medidas corporales** / **Tus medidas** |
| `Persistir` / `Consolidar` / `Auditar` / `Invalidadas` | **Guardar** / **Cargar** / **Revisar** / **Actualizadas** |
| `null` / `undefined` / `NaN` | **Sin dato** / **Vacío** / `—` |
| `Usuario 14` (`sub`), UUIDs (`ID: 8f3a1b2c`), `Sesión #42`, `Ejercicio #12` | Nombre del usuario, fecha legible, **Sesión 1**, nombre real del ejercicio |
| Fechas ISO crudas (`2026-12-28T15:04:05Z`) | Fecha formateada en español (`28 dic 2026, 3:04 p. m.`) |

---

## 2. Prohibido imprimir enums en `MAYUSCULAS` o `snake_case`

- **Nunca** renderices directamente en HTML valores crudos de backend ni en `<option>`, badges, tablas o notificaciones:
  - Prohibido en mayúsculas gritonas: `MANUAL`, `IA`, `ATLETA`, `ENTRENADOR`, `ADMIN`, `LEVE`, `MODERADA`, `SEVERA`, `ACTIVA`, `RESUELTA`, `ACTIVO`, `PAUSADO`, `COMPLETADO`, `CANCELADO`, `BORRADOR`, `APROBADO`, `RECHAZADO`, `PROGRAMADA`, `PRINCIPIANTE`, `INTERMEDIO`, `AVANZADO`, `ACEPTADO`, `REVOCADO`, `PENDING`, `CONFIRMED`, `REJECTED`, `SENT`, `DELIVERED`, `ACKNOWLEDGED`.
  - Prohibido en `MAYUSCULAS_CON_GUION_BAJO` o `snake_case`: `PENDIENTE_VALIDACION`, `AVISO_PRIVACIDAD`, `DATOS_SENSIBLES`, `IA_EXTERNA`, `CONSENTIMIENTO_ENTRENADOR`, `CASA_SIN_EQUIPO`, `CASA_CON_EQUIPO`, `SIN_EQUIPO`, `PERDER_GRASA`, `GANAR_MASA`, `PENDING_DELIVERY`, `NEEDS_CLARIFICATION`, `EN_PROCESO`, `perfil_fisico.peso_kg`, `[CONTRAINDICATION_...]`.
- **Regla técnica:** Todo enum o código de entidad/atributo debe pasar por el pipe o diccionario central de etiquetas en español con capitalización natural (*Sentence case*, ej. `Leve`, `Creado por ti`, `Pendiente de revisión`, `Peso actual`).

---

## 3. Estándares obligatorios de UI/UX (Formularios, Desplegables y Flujos)

1. **Opciones con sentido según el contexto:**
   - Al **crear** un recurso nuevo (ej. objetivo inicial en configuración inicial o nuevo objetivo), **no mostrar estados finales** (`Completado`, `Cancelado`); asignar `Activo` por defecto y reservar cambios de estado para la edición o acciones rápidas.
   - En selectores de objetivos o entidades para crear planes, priorizar/filtrar solo elementos activos y manejar el estado vacío con un mensaje claro y enlace para crear uno.
2. **Todos los inputs deben ser autoexplicativos:**
   - Todo campo numérico debe tener `<label>` visible y unidad clara (`kg`, `cm`, `%`, `min`, `seg`). Nunca depender solo de `aria-label`.
   - Preferir selectores o chips estándar en campos acotados (ej. *Género*, *Severidad*, *Nivel de actividad*) en vez de texto libre o `<option>` con párrafos largos que se cortan en móvil.
3. **Nunca pedir IDs numéricos de base de datos al usuario:**
   - Incluso en pantallas de Entrenador o Admin, seleccionar ejercicios, limitaciones o usuarios por **nombre** mediante buscador/selector.
4. **Confirmación obligatoria en acciones destructivas o irreversibles:**
   - Eliminar objetivos, borrar mediciones, revocar consentimientos críticos o solicitar eliminación de cuenta siempre requieren un diálogo de confirmación explicando consecuencias.
5. **Flujo ergonómico y cero duplicación:**
   - En formularios largos, el botón principal de guardar debe estar al **final del formulario** (accesible sin volver a subir en móvil).
   - No duplicar controles (ej. dos selectores iguales para la misma gráfica) ni bloques de perfil en el mismo contenedor.
   - Tablas de historial (mediciones, registros, pagos) ordenadas del **más reciente al más antiguo** por defecto; ocultar tablas vacías si no aportan valor.
   - En botones deshabilitados por falta de selección, mostrar qué falta elegir (ej. `"Selecciona una opción para continuar"`), nunca un texto de acción por defecto engañoso.
6. **Sin placeholders de desarrollo en producción:**
   - Prohibido mostrar textos tipo *"Contenedor listo cuando se habilite `/api/v1/...`"* o tarjetas obsoletas de *"Muy pronto..."* para módulos que ya existen.

---

## 4. Manejo de errores en servicios (`src/app/core/services/`)

- **Nunca** pasar `error.message` de `HttpErrorResponse` directo a la UI (evita mostrar `Http failure response for http://localhost:3000/api/v1/...: 500 Internal Server Error`).
- Usar siempre un mensaje controlado del BFF (si es apto para usuario) o un fallback claro en español sin mencionar nombres internos de servicios ni jerga técnica.

---

## 5. Verificación automática y checklist antes de responder
Ejecuta `npm run check:ux-copy:warn` (o `npm run check:ux-copy` tras completar HU-038) y verifica:
- [ ] ¿Todos los textos nuevos se entienden con 0 conocimiento técnico?
- [ ] ¿Ningún badge, `<option>`, tabla o toast imprime `MAYUSCULAS` crudas, `snake_case`, UUIDs o fechas ISO?
- [ ] ¿Cada desplegable ofrece solo opciones lógicas para el momento del flujo?
- [ ] ¿Cada input tiene etiqueta visible y unidad, y cada acción destructiva pide confirmación?
- [ ] ¿Los errores HTTP muestran mensajes humanos en español?

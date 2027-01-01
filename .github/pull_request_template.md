## Resumen
<!-- Explica brevemente qué cambia y por qué. -->

## Historia de usuario
- HU relacionada: #

## Alcance y arquitectura
- [ ] El cambio respeta Angular → NestJS BFF → Spring Boot Core → PostgreSQL.
- [ ] Angular consume exclusivamente el BFF (/api/v1).
- [ ] Solo Spring Boot accede directamente a PostgreSQL.
- [ ] NestJS no incorpora acceso directo/ORM a PostgreSQL.
- [ ] No se modifican historias ajenas al alcance del PR.

## Calidad UI/UX y Lenguaje Amigable (si el PR toca `frontend-angular/`)
- [ ] Cero jerga técnica ni códigos internos visibles (`Core`, `BFF`, `LLM`, `allowlist`, `HU-xxx`, `Reglas v...`, `/api/v1/...`, `null`).
- [ ] Cero enums crudos en `MAYUSCULAS` o `snake_case` en pantalla (`MANUAL`, `ATLETA`, `LEVE`, `PENDIENTE_VALIDACION`, `tabla.columna`, etc.).
- [ ] Formularios y desplegables con opciones lógicas, etiquetas/unidades visibles y confirmación en acciones destructivas.
- [ ] Errores HTTP sanitizados (nunca exponer `Http failure response for http://...`).

## Validación
- [ ] Lint ejecutado.
- [ ] Pruebas unitarias/integración ejecutadas.
- [ ] Build de producción ejecutado.
- [ ] Contratos OpenAPI/JSON Schema actualizados si aplica.
- [ ] CI de GitHub Actions está verde.

## Seguridad
- [ ] No se agregan secretos, tokens, credenciales ni archivos .env.
- [ ] Se usan variables de entorno y ejemplos sin valores reales.
- [ ] Se revisaron dependencias nuevas y permisos.

## Evidencias
<!-- Añade capturas/logs cuando aplique. -->

## Checklist
- [ ] Documentación actualizada.
- [ ] Cambios limitados a la HU indicada.
- [ ] No hay archivos generados (node_modules, dist, target, coverage).
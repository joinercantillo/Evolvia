# Instrucciones de EvolvIA para GitHub Copilot

Sigue siempre las reglas de arquitectura de `AGENTS.md`.
Cuando generes o edites código en `frontend-angular/`, aplica obligatoriamente `frontend-angular/AGENTS.md`:
- Cero jerga técnica (`Core`, `BFF`, `LLM`, `allowlist`, `endpoint`, `WebSocket`, `null`, `HU-xxx`, `/api/v1/...`) en textos visibles.
- Cero enums crudos en `MAYUSCULAS` o `snake_case` (`MANUAL`, `ATLETA`, `LEVE`, `PENDIENTE_VALIDACION`, `AVISO_PRIVACIDAD`, `perfil_fisico.peso_kg`).
- Formularios con etiquetas visibles, opciones lógicas según el contexto, confirmación en acciones destructivas y errores HTTP amigables.

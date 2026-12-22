# HU-019: Privacidad y seguridad

## Consentimientos del usuario

Los consentimientos del usuario están asociados a los alcances:

- `AVISO_PRIVACIDAD`
- `DATOS_SENSIBLES`
- `IA_EXTERNA`

Son versionados: cada consentimiento registra su versión, alcance, estado (`ACEPTADO` o `REVOCADO`) y fecha efectiva. Los consentimientos pueden revocarse y el historial debe conservarse para trazabilidad.

El alcance `IA_EXTERNA` determina cuándo pueden enviarse datos al proveedor externo de IA; solo debe hacerse para la función solicitada y cuando el consentimiento correspondiente esté aceptado.

## Consentimiento de entrenador

`CONSENTIMIENTO_ENTRENADOR` es independiente de los consentimientos generales del usuario. Se identifica por `entrenador_id` y registra si acepta el tratamiento de datos, la fecha de consentimiento y la URL opcional del certificado.

Su revisión tiene estados `PENDIENTE`, `APROBADO` y `RECHAZADO`. Solo un usuario con rol `ADMIN` puede actualizar el estado de revisión y debe quedar trazado quién realizó la revisión, cuándo y el motivo opcional.

## Minimización y auditoría de logs

Las solicitudes al LLM deben limitarse a los campos estrictamente necesarios para la extracción o función solicitada. No deben incluir identificadores personales innecesarios, como email o `userId`, ni credenciales.

Los logs no deben registrar tokens de autorización, contraseñas, prompts sensibles ni respuestas con datos físicos o médicos innecesarios. Cuando se necesite correlación, deben registrarse únicamente metadatos técnicos mínimos, como identificador de correlación, ruta, método y duración.

## Exportación y eliminación

La exportación JSON debe contener los datos disponibles del usuario, como perfil, medidas, objetivos y sesiones, sin incluir secretos ni hashes de credenciales. El usuario puede solicitar la descarga desde la sección de privacidad.

La solicitud de eliminación registra motivo opcional y fecha, y mantiene un estado trazable —por ejemplo `PENDIENTE`, `EN_PROCESO`, `COMPLETADA`, `RECHAZADA` o `FALLIDA`— junto con fecha de resolución y resultado cuando esté disponible.

## Lineamientos básicos de retención

- Conservar el mínimo de datos necesario para la operación y las obligaciones aplicables.
- Mantener consentimientos y solicitudes de eliminación con historial trazable; no sobrescribir ni borrar registros históricos.
- Restringir el acceso a datos sensibles por autorización y principio de mínimo privilegio.
- Revisar y limitar periódicamente datos temporales, copias de exportación y registros técnicos según su necesidad y las políticas aplicables.
- Eliminar o anonimizar datos personales cuando vence su finalidad o se acepta una solicitud válida, respetando obligaciones legales y registros de auditoría que deban conservarse.

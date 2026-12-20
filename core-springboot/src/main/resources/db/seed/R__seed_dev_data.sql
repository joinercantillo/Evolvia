-- EVOLVIA — Seed ficticio e idempotente para entornos dev y test
-- Todos los datos son 100% sintéticos (sin información personal real).
-- Puede ejecutarse múltiples veces sin generar duplicados.

INSERT INTO usuario (id, nombre, email, password_hash, rol, activo, fecha_nacimiento, genero, fecha_registro)
VALUES
    (1, 'Atleta Demo', 'atleta.demo@evolvia.test', '$2a$12$R96.u3NnwORzAnsqvuKnBeuxX15OZZzOdo.UP3r.52lW8dgveyTmC', 'ATLETA', TRUE, DATE '1998-05-14', 'M', DATE '2026-01-10'),
    (2, 'Entrenador Demo', 'entrenador.demo@evolvia.test', '$2a$12$yvPw/g8PqJgrGctNBma0DumHZAY4a6Y4ABipu9H/GZTUmwBbSSfTG', 'ENTRENADOR', TRUE, DATE '1991-09-22', 'F', DATE '2026-01-05'),
    (3, 'Admin Demo', 'admin.demo@evolvia.test', '$2a$12$8VT/kjjfYELXMIPcFEio.eOMglnDGnhZsg4LnlN7KPUQENwnuMKMC', 'ADMIN', TRUE, DATE '1989-03-01', 'NB', DATE '2026-01-01')
ON CONFLICT (id) DO UPDATE SET password_hash = EXCLUDED.password_hash;

INSERT INTO perfil_fisico (id, usuario_id, estatura_cm, peso_kg, nivel_actividad, condiciones_medicas)
VALUES
    (1, 1, 175.0, 76.5, 'MODERADO', 'Sin condiciones crónicas; molestia leve en rodilla izquierda')
ON CONFLICT DO NOTHING;

INSERT INTO objetivo (id, usuario_id, tipo, valor_meta, fecha_limite, estado)
VALUES
    (1, 1, 'perder grasa', 72.0, DATE '2026-06-30', 'ACTIVO')
ON CONFLICT DO NOTHING;

INSERT INTO limitacion (id, usuario_id, zona_corporal, descripcion, severidad, fecha_reporte)
VALUES
    (1, 1, 'rodilla izquierda', 'Molestia leve al flexionar bajo impacto alto', 'LEVE', DATE '2026-01-12')
ON CONFLICT DO NOTHING;

INSERT INTO entrenador (id, usuario_id, certificaciones, anatomia_certificada, fisiologia_certificada, primeros_auxilios_certificado, calificacion)
VALUES
    (1, 2, 'Certificación Demo NSCA-CPT', TRUE, TRUE, TRUE, 4.8)
ON CONFLICT DO NOTHING;

INSERT INTO consentimiento_entrenador (id, entrenador_id, acepta_tratamiento_datos, fecha_consentimiento, url_certificado, estado_revision, revisado_por_id, fecha_revision)
VALUES
    (1, 1, TRUE, TIMESTAMP '2026-01-06 10:00:00', 'https://example.test/certs/entrenador-demo.pdf', 'APROBADO', 3, TIMESTAMP '2026-01-07 14:30:00')
ON CONFLICT DO NOTHING;

INSERT INTO ranking_entrenador (id, entrenador_id, usuario_id, puntuacion, comentario, fecha_calificacion)
VALUES
    (1, 1, 1, 4.8, 'Excelente seguimiento y adaptación de rutina ficticia', TIMESTAMP '2026-02-01 18:00:00')
ON CONFLICT DO NOTHING;

INSERT INTO ejercicio (id, nombre, grupo_muscular, nivel_dificultad, descripcion, tecnica_correcta)
VALUES
    (1, 'Puente de glúteo', 'gluteos', 'PRINCIPIANTE', 'Ejercicio de bajo impacto para cadena posterior', 'Elevar cadera manteniendo abdomen activo y rodillas alineadas'),
    (2, 'Sentadilla con salto', 'piernas', 'AVANZADO', 'Ejercicio pliométrico de alto impacto', 'Aterrizar suave flexionando cadera y rodillas'),
    (3, 'Remo con banda elástica', 'espalda', 'PRINCIPIANTE', 'Tracción horizontal segura en casa', 'Retraer escápulas manteniendo columna neutra')
ON CONFLICT DO NOTHING;

INSERT INTO contraindicacion (id, ejercicio_id, limitacion_id, motivo)
VALUES
    (1, 2, 1, 'Alto impacto articular contraindicado para molestia en rodilla izquierda')
ON CONFLICT DO NOTHING;

INSERT INTO recomendacion_ia (id, usuario_id, entrenador_id, limitacion_id, ejercicio_id, accion_sugerida, confianza, estado_validacion, fecha_generacion)
VALUES
    (1, 1, 1, 1, 1, 'Sustituir impacto alto por puente de glúteo controlado', 0.92, 'APROBADA', TIMESTAMP '2026-01-13 09:00:00')
ON CONFLICT DO NOTHING;

INSERT INTO consulta_asesoria (id, usuario_id, entrenador_id, recomendacion_id, canal, fecha_hora, resolucion)
VALUES
    (1, 1, 1, 1, 'mensaje', TIMESTAMP '2026-01-13 11:30:00', 'Entrenador aprobó la sustitución de ejercicio de bajo impacto')
ON CONFLICT DO NOTHING;

INSERT INTO medicion_antropometrica (id, usuario_id, fecha, peso_kg, porcentaje_grasa, circunferencia_cintura_cm, circunferencia_cadera_cm)
VALUES
    (1, 1, DATE '2026-01-10', 76.5, 21.4, 86.0, 98.0),
    (2, 1, DATE '2026-02-01', 75.2, 20.6, 84.5, 97.5)
ON CONFLICT DO NOTHING;

INSERT INTO registro_progreso (id, usuario_id, medicion_id, fecha, indicador, valor)
VALUES
    (1, 1, 2, DATE '2026-02-01', 'peso_kg', 75.2)
ON CONFLICT DO NOTHING;

INSERT INTO programa_entrenamiento (id, usuario_id, entrenador_id, objetivo_id, nombre, fecha_inicio, fecha_fin, origen)
VALUES
    (1, 1, 1, 1, 'Plan Base Demo Bajo Impacto', DATE '2026-01-15', DATE '2026-02-15', 'IA')
ON CONFLICT DO NOTHING;

INSERT INTO semana_programa (id, programa_id, numero_semana, enfoque)
VALUES
    (1, 1, 1, 'Adaptación neuromuscular y técnica')
ON CONFLICT DO NOTHING;

INSERT INTO sesion_entrenamiento (id, semana_id, usuario_id, fecha_hora, estado, duracion_min)
VALUES
    (1, 1, 1, TIMESTAMP '2026-01-16 07:30:00', 'COMPLETADA', 45)
ON CONFLICT DO NOTHING;

INSERT INTO detalle_sesion (id, sesion_id, ejercicio_id, series, repeticiones, carga_kg, descanso_seg)
VALUES
    (1, 1, 1, 3, 12, 0.0, 60),
    (2, 1, 3, 3, 15, 10.0, 45)
ON CONFLICT DO NOTHING;

INSERT INTO notificaciones (id, usuario_id, tipo, titulo, mensaje, leida, url_destino, fecha_creacion, fecha_expiracion)
VALUES
    (1, 1, 'PLAN_APROBADO', 'Plan demo aprobado', 'Tu plan de entrenamiento bajo impacto fue validado.', FALSE, '/athlete/plan', TIMESTAMP '2026-01-14 08:00:00', TIMESTAMP '2026-02-13 08:00:00')
ON CONFLICT DO NOTHING;

-- Sincronizar secuencias para que futuras inserciones sin ID explícito no colisionen
SELECT setval(pg_get_serial_sequence('usuario', 'id'), COALESCE((SELECT MAX(id) FROM usuario), 1), TRUE);
SELECT setval(pg_get_serial_sequence('perfil_fisico', 'id'), COALESCE((SELECT MAX(id) FROM perfil_fisico), 1), TRUE);
SELECT setval(pg_get_serial_sequence('objetivo', 'id'), COALESCE((SELECT MAX(id) FROM objetivo), 1), TRUE);
SELECT setval(pg_get_serial_sequence('limitacion', 'id'), COALESCE((SELECT MAX(id) FROM limitacion), 1), TRUE);
SELECT setval(pg_get_serial_sequence('entrenador', 'id'), COALESCE((SELECT MAX(id) FROM entrenador), 1), TRUE);
SELECT setval(pg_get_serial_sequence('consentimiento_entrenador', 'id'), COALESCE((SELECT MAX(id) FROM consentimiento_entrenador), 1), TRUE);
SELECT setval(pg_get_serial_sequence('ranking_entrenador', 'id'), COALESCE((SELECT MAX(id) FROM ranking_entrenador), 1), TRUE);
SELECT setval(pg_get_serial_sequence('ejercicio', 'id'), COALESCE((SELECT MAX(id) FROM ejercicio), 1), TRUE);
SELECT setval(pg_get_serial_sequence('contraindicacion', 'id'), COALESCE((SELECT MAX(id) FROM contraindicacion), 1), TRUE);
SELECT setval(pg_get_serial_sequence('recomendacion_ia', 'id'), COALESCE((SELECT MAX(id) FROM recomendacion_ia), 1), TRUE);
SELECT setval(pg_get_serial_sequence('consulta_asesoria', 'id'), COALESCE((SELECT MAX(id) FROM consulta_asesoria), 1), TRUE);
SELECT setval(pg_get_serial_sequence('medicion_antropometrica', 'id'), COALESCE((SELECT MAX(id) FROM medicion_antropometrica), 1), TRUE);
SELECT setval(pg_get_serial_sequence('registro_progreso', 'id'), COALESCE((SELECT MAX(id) FROM registro_progreso), 1), TRUE);
SELECT setval(pg_get_serial_sequence('programa_entrenamiento', 'id'), COALESCE((SELECT MAX(id) FROM programa_entrenamiento), 1), TRUE);
SELECT setval(pg_get_serial_sequence('semana_programa', 'id'), COALESCE((SELECT MAX(id) FROM semana_programa), 1), TRUE);
SELECT setval(pg_get_serial_sequence('sesion_entrenamiento', 'id'), COALESCE((SELECT MAX(id) FROM sesion_entrenamiento), 1), TRUE);
SELECT setval(pg_get_serial_sequence('detalle_sesion', 'id'), COALESCE((SELECT MAX(id) FROM detalle_sesion), 1), TRUE);
SELECT setval(pg_get_serial_sequence('notificaciones', 'id'), COALESCE((SELECT MAX(id) FROM notificaciones), 1), TRUE);

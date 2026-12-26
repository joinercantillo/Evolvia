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

INSERT INTO ejercicio (
    id, nombre, grupo_muscular, nivel_dificultad, descripcion, tecnica_correcta,
    equipo, entorno, media_url, media_tipo, media_alt, media_fuente, media_licencia
)
VALUES
    (
        1,
        'Puente de glúteo',
        'gluteos',
        'PRINCIPIANTE',
        'Ejercicio de bajo impacto para fortalecer glúteos, isquiotibiales y estabilidad pélvica.',
        'Acuéstate boca arriba con rodillas flexionadas al ancho de cadera. Activa el abdomen, empuja con los talones y eleva la cadera hasta alinear hombros, cadera y rodillas sin hiperextender la zona lumbar.',
        'COLCHONETA',
        'CASA_SIN_EQUIPO',
        '/exercises/puente-gluteo.svg',
        'IMAGEN',
        'Ilustración técnica de puente de glúteo en colchoneta con rodillas flexionadas y cadera elevada alineada.',
        'EvolvIA Biblioteca Ilustrada',
        'CC BY 4.0'
    ),
    (
        2,
        'Sentadilla con salto',
        'piernas',
        'AVANZADO',
        'Ejercicio pliométrico de alto impacto para potencia explosiva de tren inferior.',
        'Desciende en sentadilla controlada con espalda neutra, impulsa verticalmente extendiendo cadera y tobillos y aterriza amortiguando de forma progresiva sobre la parte media del pie.',
        'SIN_EQUIPO',
        'CASA_SIN_EQUIPO',
        '/exercises/sentadilla-salto.svg',
        'IMAGEN',
        'Ilustración técnica de sentadilla con salto mostrando fase de impulso vertical y aterrizaje amortiguado.',
        'EvolvIA Biblioteca Ilustrada',
        'CC BY 4.0'
    ),
    (
        3,
        'Remo con banda elástica',
        'espalda',
        'PRINCIPIANTE',
        'Tracción horizontal controlada para fortalecer dorsal, romboides y estabilidad escapular.',
        'Sujeta la banda anclada al frente o bajo los pies, mantén la columna neutra y lleva los codos hacia atrás retrayendo escápulas sin encoger los hombros.',
        'BANDA_ELASTICA',
        'CASA_CON_EQUIPO',
        '/exercises/remo-banda.svg',
        'IMAGEN',
        'Ilustración técnica de remo sentado con banda elástica y retracción escapular controlada.',
        'EvolvIA Biblioteca Ilustrada',
        'CC BY 4.0'
    ),
    (
        4,
        'Prensa de piernas',
        'piernas',
        'INTERMEDIO',
        'Empuje guiado de tren inferior para cuádriceps y glúteos con carga controlada en máquina.',
        'Apoya completamente espalda baja y cadera en el respaldo, coloca los pies al ancho de hombros en la plataforma y empuja sin bloquear por completo las rodillas.',
        'MAQUINA',
        'GIMNASIO',
        '/exercises/prensa-piernas.svg',
        'IMAGEN',
        'Ilustración técnica de prensa de piernas en máquina con espalda apoyada y rango controlado.',
        'EvolvIA Biblioteca Ilustrada',
        'CC BY 4.0'
    ),
    (
        5,
        'Curl femoral',
        'isquiotibiales',
        'INTERMEDIO',
        'Aislamiento guiado de isquiotibiales que mejora la estabilidad posterior de la rodilla.',
        'Ajusta el rodillo sobre el tobillo, fija la cadera contra el banco y flexiona las rodillas de forma controlada evitando impulsos lumbares.',
        'MAQUINA',
        'GIMNASIO',
        '/exercises/curl-femoral.svg',
        'IMAGEN',
        'Ilustración técnica de curl femoral en máquina con flexión controlada de rodillas.',
        'EvolvIA Biblioteca Ilustrada',
        'CC BY 4.0'
    ),
    (
        6,
        'Press de banca',
        'pecho',
        'INTERMEDIO',
        'Empuje horizontal compuesto para pectorales, deltoides anterior y tríceps.',
        'Apoya pies firmes en el suelo, retrae escápulas sobre el banco, desciende la barra con control hacia la línea media del pecho y empuja de forma estable.',
        'BARRA',
        'GIMNASIO',
        '/exercises/press-banca.svg',
        'IMAGEN',
        'Ilustración técnica de press de banca con barra, escápulas retraídas y trayectoria controlada.',
        'EvolvIA Biblioteca Ilustrada',
        'CC BY 4.0'
    ),
    (
        7,
        'Dominadas',
        'espalda',
        'AVANZADO',
        'Tracción vertical de alta demanda para espalda alta, dorsal ancho y bíceps.',
        'Sujeta la barra ligeramente más ancho que los hombros, inicia deprimiendo escápulas y eleva el pecho hacia la barra evitando balanceos del tronco.',
        'BARRA',
        'GIMNASIO',
        '/exercises/dominadas.svg',
        'IMAGEN',
        'Ilustración técnica de dominadas en barra fija con tronco estable y tracción vertical.',
        'EvolvIA Biblioteca Ilustrada',
        'CC BY 4.0'
    ),
    (
        8,
        'Plancha',
        'core',
        'PRINCIPIANTE',
        'Estabilización isométrica de core, cintura pélvica y faja abdominal sin impacto.',
        'Apoya antebrazos debajo de los hombros, alinea cabeza, torso y talones activando abdomen y glúteos sin dejar caer la zona lumbar.',
        'COLCHONETA',
        'CASA_SIN_EQUIPO',
        '/exercises/plancha.svg',
        'IMAGEN',
        'Ilustración técnica de plancha isométrica sobre antebrazos manteniendo alineación neutra del cuerpo.',
        'EvolvIA Biblioteca Ilustrada',
        'CC BY 4.0'
    ),
    (
        9,
        'Sentadilla profunda',
        'piernas',
        'AVANZADO',
        'Sentadilla de rango completo con alta flexión articular para fuerza de tren inferior.',
        'Con la barra estable sobre trapecios, desciende manteniendo rodillas alineadas con las puntas de los pies y torso erguido hasta superar el paralelo con control.',
        'BARRA',
        'GIMNASIO',
        '/exercises/sentadilla-profunda.svg',
        'IMAGEN',
        'Ilustración técnica de sentadilla profunda con barra mostrando alineación de columna y rodillas.',
        'EvolvIA Biblioteca Ilustrada',
        'CC BY 4.0'
    ),
    (
        10,
        'Sentadilla asistida a silla',
        'piernas',
        'PRINCIPIANTE',
        'Variante segura de tren inferior con rango controlado y bajo estrés articular para casa sin equipo.',
        'Colócate frente a una silla estable, lleva la cadera atrás hasta tocar suavemente el asiento manteniendo el peso repartido y vuelve a incorporarte sin rebotar.',
        'SIN_EQUIPO',
        'CASA_SIN_EQUIPO',
        '/exercises/sentadilla-silla.svg',
        'IMAGEN',
        'Ilustración técnica de sentadilla asistida a silla con descenso controlado y rodillas alineadas.',
        'EvolvIA Biblioteca Ilustrada',
        'CC BY 4.0'
    ),
    (
        11,
        'Extensión de rodilla con banda elástica',
        'piernas',
        'PRINCIPIANTE',
        'Fortalecimiento progresivo de cuádriceps en rango cómodo usando banda elástica en casa.',
        'Sentado con espalda erguida y banda anclada al tobillo, extiende la rodilla suavemente manteniendo 2 segundos en contracción y regresa sin tirones.',
        'BANDA_ELASTICA',
        'CASA_CON_EQUIPO',
        '/exercises/extension-banda.svg',
        'IMAGEN',
        'Ilustración técnica de extensión de rodilla sentado con banda elástica de resistencia moderada.',
        'EvolvIA Biblioteca Ilustrada',
        'CC BY 4.0'
    ),
    (
        12,
        'Flexiones inclinadas en pared',
        'pecho',
        'PRINCIPIANTE',
        'Empuje progresivo de tren superior apto para casa sin equipo y baja carga en muñecas y hombros.',
        'Apoya las palmas sobre una pared firme a la altura del pecho, mantén el cuerpo recto como una tabla, flexiona codos a 45 grados acercando el pecho y empuja suavemente.',
        'SIN_EQUIPO',
        'CASA_SIN_EQUIPO',
        NULL,
        NULL,
        'Guía textual accesible: de pie frente a una pared a un paso de distancia, apoya manos al ancho de hombros, acerca el pecho en bloque manteniendo abdomen firme y empuja hasta extender codos sin bloquearlos.',
        'EvolvIA Guía Técnica Accesible',
        'CC BY 4.0'
    )
ON CONFLICT (id) DO UPDATE SET
    nombre = EXCLUDED.nombre,
    grupo_muscular = EXCLUDED.grupo_muscular,
    nivel_dificultad = EXCLUDED.nivel_dificultad,
    descripcion = EXCLUDED.descripcion,
    tecnica_correcta = EXCLUDED.tecnica_correcta,
    equipo = EXCLUDED.equipo,
    entorno = EXCLUDED.entorno,
    media_url = EXCLUDED.media_url,
    media_tipo = EXCLUDED.media_tipo,
    media_alt = EXCLUDED.media_alt,
    media_fuente = EXCLUDED.media_fuente,
    media_licencia = EXCLUDED.media_licencia;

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

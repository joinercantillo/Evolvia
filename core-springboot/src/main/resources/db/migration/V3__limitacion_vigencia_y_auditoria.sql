-- EVOLVIA — HU-007: vigencia de limitaciones, unicidad de contraindicaciones,
-- estado INVALIDADA en recomendaciones IA y auditoría de acceso a datos de salud

ALTER TABLE limitacion
    ADD COLUMN estado VARCHAR(30) NOT NULL DEFAULT 'ACTIVA',
    ADD COLUMN actualizada_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD CONSTRAINT chk_limitacion_estado CHECK (estado IN ('ACTIVA', 'RESUELTA'));

CREATE INDEX idx_limitacion_usuario_estado ON limitacion (usuario_id, estado);

ALTER TABLE contraindicacion
    ADD CONSTRAINT uk_contraindicacion_ejercicio_limitacion UNIQUE (ejercicio_id, limitacion_id);

ALTER TABLE recomendacion_ia
    DROP CONSTRAINT chk_recomendacion_estado,
    ADD CONSTRAINT chk_recomendacion_estado CHECK (
        estado_validacion IN ('PENDIENTE_VALIDACION', 'APROBADA', 'RECHAZADA', 'INVALIDADA')
    );

CREATE TABLE auditoria_limitacion (
    id BIGSERIAL PRIMARY KEY,
    usuario_actor_id INTEGER NOT NULL,
    rol_actor VARCHAR(30) NOT NULL,
    usuario_objetivo_id INTEGER,
    limitacion_id INTEGER,
    accion VARCHAR(60) NOT NULL,
    detalle VARCHAR(255),
    fecha_evento TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_auditoria_limitacion_usuario_objetivo
    ON auditoria_limitacion (usuario_objetivo_id, fecha_evento);

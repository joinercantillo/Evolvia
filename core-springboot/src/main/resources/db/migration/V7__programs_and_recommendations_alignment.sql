-- EVOLVIA — HU-011 / HU-016: ciclo de vida de programas de entrenamiento y
-- recomendaciones IA opcionales sin limitación activa

ALTER TABLE programa_entrenamiento
    ADD COLUMN estado_validacion VARCHAR(30) NOT NULL DEFAULT 'BORRADOR',
    ADD CONSTRAINT chk_programa_estado_validacion CHECK (
        estado_validacion IN (
            'BORRADOR',
            'PENDIENTE_VALIDACION',
            'APROBADO',
            'ACTIVO',
            'RECHAZADO',
            'ARCHIVADO'
        )
    );

ALTER TABLE recomendacion_ia
    ALTER COLUMN limitacion_id DROP NOT NULL,
    ADD COLUMN programa_id INTEGER,
    ADD CONSTRAINT fk_recomendacion_programa FOREIGN KEY (programa_id) REFERENCES programa_entrenamiento (id);

CREATE INDEX idx_programa_usuario_estado ON programa_entrenamiento (usuario_id, estado_validacion);
CREATE INDEX idx_recomendacion_programa ON recomendacion_ia (programa_id);

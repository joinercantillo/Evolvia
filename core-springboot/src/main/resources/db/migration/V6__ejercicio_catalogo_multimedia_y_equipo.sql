-- HU-009: Metadatos de equipo, entorno y recursos multimedia accesibles con procedencia/licencia

ALTER TABLE ejercicio
    ADD COLUMN equipo VARCHAR(80) NOT NULL DEFAULT 'SIN_EQUIPO',
    ADD COLUMN entorno VARCHAR(40) NOT NULL DEFAULT 'CASA_SIN_EQUIPO',
    ADD COLUMN media_url VARCHAR(500),
    ADD COLUMN media_tipo VARCHAR(20),
    ADD COLUMN media_alt TEXT,
    ADD COLUMN media_fuente VARCHAR(150),
    ADD COLUMN media_licencia VARCHAR(120),
    ADD CONSTRAINT chk_ejercicio_entorno
        CHECK (entorno IN ('CASA_SIN_EQUIPO', 'CASA_CON_EQUIPO', 'GIMNASIO')),
    ADD CONSTRAINT chk_ejercicio_media_tipo
        CHECK (media_tipo IS NULL OR media_tipo IN ('IMAGEN', 'GIF', 'VIDEO'));

CREATE INDEX idx_ejercicio_grupo_muscular ON ejercicio (grupo_muscular);
CREATE INDEX idx_ejercicio_nivel_dificultad ON ejercicio (nivel_dificultad);
CREATE INDEX idx_ejercicio_entorno ON ejercicio (entorno);
CREATE INDEX idx_ejercicio_equipo ON ejercicio (equipo);

-- EVOLVIA — HU-020: Eventos de dolor y emergencia
-- Propietario exclusivo: Core Spring Boot (PostgreSQL único)
-- Compatible con V1__init_schema.sql (18 entidades del DER)

CREATE TABLE evento_emergencia (
    id BIGSERIAL PRIMARY KEY,
    usuario_id INTEGER NOT NULL,
    sesion_id INTEGER,
    tipo VARCHAR(20) NOT NULL,
    estado VARCHAR(30) NOT NULL DEFAULT 'CREATED',
    fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    entrenador_destinatario_id INTEGER,
    estado_entrega VARCHAR(30) NOT NULL DEFAULT 'PENDING_DELIVERY',
    reconocimiento BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_reconocimiento TIMESTAMP,
    resolucion TEXT,
    fecha_resolucion TIMESTAMP,
    idempotency_key VARCHAR(255) NOT NULL,
    protocolo_mostrado BOOLEAN NOT NULL DEFAULT FALSE,
    fallback_usado BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT fk_evento_emergencia_usuario FOREIGN KEY (usuario_id) REFERENCES usuario (id),
    CONSTRAINT fk_evento_emergencia_sesion FOREIGN KEY (sesion_id) REFERENCES sesion_entrenamiento (id),
    CONSTRAINT fk_evento_emergencia_entrenador FOREIGN KEY (entrenador_destinatario_id) REFERENCES entrenador (id),
    CONSTRAINT uk_evento_emergencia_idempotency UNIQUE (idempotency_key),
    CONSTRAINT chk_evento_emergencia_tipo CHECK (tipo IN ('DOLORE', 'EMERGENCIA')),
    CONSTRAINT chk_evento_emergencia_estado CHECK (
        estado IN ('CREATED', 'PENDING_DELIVERY', 'SENT', 'DELIVERED', 'ACKNOWLEDGED', 'FAILED', 'EXPIRED')
    ),
    CONSTRAINT chk_evento_emergencia_estado_entrega CHECK (
        estado_entrega IN ('PENDING_DELIVERY', 'SENT', 'DELIVERED', 'ACKNOWLEDGED', 'FAILED', 'EXPIRED')
    )
);

CREATE INDEX idx_evento_emergencia_usuario ON evento_emergencia (usuario_id);
CREATE INDEX idx_evento_emergencia_sesion ON evento_emergencia (sesion_id);
CREATE INDEX idx_evento_emergencia_entrenador ON evento_emergencia (entrenador_destinatario_id);
CREATE INDEX idx_evento_emergencia_estado ON evento_emergencia (estado);
CREATE INDEX idx_evento_emergencia_idempotency ON evento_emergencia (idempotency_key);

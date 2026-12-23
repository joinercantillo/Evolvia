package com.riwi.evolvia.infrastructure.jpa.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;

@Entity
@Table(
		name = "evento_emergencia",
		indexes = {
				@Index(name = "idx_evento_emergencia_usuario", columnList = "usuario_id"),
				@Index(name = "idx_evento_emergencia_sesion", columnList = "sesion_id"),
				@Index(name = "idx_evento_emergencia_entrenador", columnList = "entrenador_destinatario_id"),
				@Index(name = "idx_evento_emergencia_estado", columnList = "estado"),
				@Index(name = "idx_evento_emergencia_idempotency", columnList = "idempotency_key")
		},
		uniqueConstraints = {
				@UniqueConstraint(name = "uk_evento_emergencia_idempotency", columnNames = "idempotency_key")
		}
)
public class EventoEmergenciaEntity {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "usuario_id", nullable = false)
	private Integer usuarioId;

	@Column(name = "sesion_id")
	private Integer sesionId;

	@Column(name = "tipo", nullable = false, length = 20)
	private String tipo;

	@Column(name = "estado", nullable = false, length = 30)
	private String estado;

	@Column(name = "fecha_creacion", nullable = false)
	private Instant fechaCreacion;

	@Column(name = "entrenador_destinatario_id")
	private Integer entrenadorDestinatarioId;

	@Column(name = "estado_entrega", nullable = false, length = 30)
	private String estadoEntrega;

	@Column(name = "reconocimiento", nullable = false)
	private Boolean reconocimiento;

	@Column(name = "fecha_reconocimiento")
	private Instant fechaReconocimiento;

	@Column(name = "resolucion", length = 1000)
	private String resolucion;

	@Column(name = "fecha_resolucion")
	private Instant fechaResolucion;

	@Column(name = "idempotency_key", nullable = false, length = 255)
	private String idempotencyKey;

	@Column(name = "protocolo_mostrado", nullable = false)
	private Boolean protocoloMostrado;

	@Column(name = "fallback_usado", nullable = false)
	private Boolean fallbackUsado;

	public EventoEmergenciaEntity() {
		this.reconocimiento = false;
		this.protocoloMostrado = false;
		this.fallbackUsado = false;
	}

	public Long getId() { return id; }
	public void setId(Long id) { this.id = id; }

	public Integer getUsuarioId() { return usuarioId; }
	public void setUsuarioId(Integer usuarioId) { this.usuarioId = usuarioId; }

	public Integer getSesionId() { return sesionId; }
	public void setSesionId(Integer sesionId) { this.sesionId = sesionId; }

	public String getTipo() { return tipo; }
	public void setTipo(String tipo) { this.tipo = tipo; }

	public String getEstado() { return estado; }
	public void setEstado(String estado) { this.estado = estado; }

	public Instant getFechaCreacion() { return fechaCreacion; }
	public void setFechaCreacion(Instant fechaCreacion) { this.fechaCreacion = fechaCreacion; }

	public Integer getEntrenadorDestinatarioId() { return entrenadorDestinatarioId; }
	public void setEntrenadorDestinatarioId(Integer entrenadorDestinatarioId) { this.entrenadorDestinatarioId = entrenadorDestinatarioId; }

	public String getEstadoEntrega() { return estadoEntrega; }
	public void setEstadoEntrega(String estadoEntrega) { this.estadoEntrega = estadoEntrega; }

	public Boolean isReconocimiento() { return reconocimiento; }
	public void setReconocimiento(Boolean reconocimiento) { this.reconocimiento = reconocimiento; }

	public Instant getFechaReconocimiento() { return fechaReconocimiento; }
	public void setFechaReconocimiento(Instant fechaReconocimiento) { this.fechaReconocimiento = fechaReconocimiento; }

	public String getResolucion() { return resolucion; }
	public void setResolucion(String resolucion) { this.resolucion = resolucion; }

	public Instant getFechaResolucion() { return fechaResolucion; }
	public void setFechaResolucion(Instant fechaResolucion) { this.fechaResolucion = fechaResolucion; }

	public String getIdempotencyKey() { return idempotencyKey; }
	public void setIdempotencyKey(String idempotencyKey) { this.idempotencyKey = idempotencyKey; }

	public Boolean isProtocoloMostrado() { return protocoloMostrado; }
	public void setProtocoloMostrado(Boolean protocoloMostrado) { this.protocoloMostrado = protocoloMostrado; }

	public Boolean isFallbackUsado() { return fallbackUsado; }
	public void setFallbackUsado(Boolean fallbackUsado) { this.fallbackUsado = fallbackUsado; }
}

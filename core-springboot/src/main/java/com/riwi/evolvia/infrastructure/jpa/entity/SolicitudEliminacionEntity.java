package com.riwi.evolvia.infrastructure.jpa.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

@Entity
@Table(name = "solicitud_eliminacion")
public class SolicitudEliminacionEntity {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Integer id;
	@Column(name = "usuario_id", nullable = false)
	private Integer userId;
	@Column(name = "estado", nullable = false)
	private String status;
	@Column(name = "motivo")
	private String reason;
	@Column(name = "fecha_solicitud", nullable = false)
	private LocalDateTime requestedAt;
	@Column(name = "fecha_resolucion")
	private LocalDateTime resolvedAt;
	@Column(name = "resultado")
	private String result;

	public SolicitudEliminacionEntity() {
	}

	public Integer getId() { return id; }
	public void setId(Integer id) { this.id = id; }
	public Integer getUserId() { return userId; }
	public void setUserId(Integer userId) { this.userId = userId; }
	public String getStatus() { return status; }
	public void setStatus(String status) { this.status = status; }
	public String getReason() { return reason; }
	public void setReason(String reason) { this.reason = reason; }
	public LocalDateTime getRequestedAt() { return requestedAt; }
	public void setRequestedAt(LocalDateTime requestedAt) { this.requestedAt = requestedAt; }
	public LocalDateTime getResolvedAt() { return resolvedAt; }
	public void setResolvedAt(LocalDateTime resolvedAt) { this.resolvedAt = resolvedAt; }
	public String getResult() { return result; }
	public void setResult(String result) { this.result = result; }
}

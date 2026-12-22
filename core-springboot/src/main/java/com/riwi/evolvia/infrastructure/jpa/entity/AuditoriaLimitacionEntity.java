package com.riwi.evolvia.infrastructure.jpa.entity;

import com.riwi.evolvia.domain.UserRole;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

@Entity
@Table(name = "auditoria_limitacion")
public class AuditoriaLimitacionEntity {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "usuario_actor_id", nullable = false)
	private Integer actorUserId;

	@Enumerated(EnumType.STRING)
	@Column(name = "rol_actor", nullable = false, length = 30)
	private UserRole actorRole;

	@Column(name = "usuario_objetivo_id")
	private Integer targetUserId;

	@Column(name = "limitacion_id")
	private Integer limitationId;

	@Column(name = "accion", nullable = false, length = 60)
	private String action;

	@Column(name = "detalle", length = 255)
	private String detail;

	@Column(name = "fecha_evento", nullable = false)
	private LocalDateTime eventTimestamp;

	public AuditoriaLimitacionEntity() {
	}

	public Long getId() { return id; }
	public void setId(Long id) { this.id = id; }
	public Integer getActorUserId() { return actorUserId; }
	public void setActorUserId(Integer actorUserId) { this.actorUserId = actorUserId; }
	public UserRole getActorRole() { return actorRole; }
	public void setActorRole(UserRole actorRole) { this.actorRole = actorRole; }
	public Integer getTargetUserId() { return targetUserId; }
	public void setTargetUserId(Integer targetUserId) { this.targetUserId = targetUserId; }
	public Integer getLimitationId() { return limitationId; }
	public void setLimitationId(Integer limitationId) { this.limitationId = limitationId; }
	public String getAction() { return action; }
	public void setAction(String action) { this.action = action; }
	public String getDetail() { return detail; }
	public void setDetail(String detail) { this.detail = detail; }
	public LocalDateTime getEventTimestamp() { return eventTimestamp; }
	public void setEventTimestamp(LocalDateTime eventTimestamp) { this.eventTimestamp = eventTimestamp; }
}

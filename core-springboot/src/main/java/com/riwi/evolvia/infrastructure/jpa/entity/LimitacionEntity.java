package com.riwi.evolvia.infrastructure.jpa.entity;

import com.riwi.evolvia.domain.LimitationStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "limitacion")
public class LimitacionEntity {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Integer id;

	@Column(name = "usuario_id", nullable = false)
	private Integer userId;

	@Column(name = "zona_corporal", nullable = false, length = 100)
	private String bodyZone;

	@Column(name = "descripcion")
	private String description;

	@Column(name = "severidad", nullable = false, length = 50)
	private String severity;

	@Enumerated(EnumType.STRING)
	@Column(name = "estado", nullable = false, length = 30)
	private LimitationStatus status;

	@Column(name = "fecha_reporte", nullable = false)
	private LocalDate reportDate;

	@Column(name = "actualizada_en", nullable = false)
	private LocalDateTime updatedAt;

	public LimitacionEntity() {
	}

	public Integer getId() { return id; }
	public void setId(Integer id) { this.id = id; }
	public Integer getUserId() { return userId; }
	public void setUserId(Integer userId) { this.userId = userId; }
	public String getBodyZone() { return bodyZone; }
	public void setBodyZone(String bodyZone) { this.bodyZone = bodyZone; }
	public String getDescription() { return description; }
	public void setDescription(String description) { this.description = description; }
	public String getSeverity() { return severity; }
	public void setSeverity(String severity) { this.severity = severity; }
	public LimitationStatus getStatus() { return status; }
	public void setStatus(LimitationStatus status) { this.status = status; }
	public LocalDate getReportDate() { return reportDate; }
	public void setReportDate(LocalDate reportDate) { this.reportDate = reportDate; }
	public LocalDateTime getUpdatedAt() { return updatedAt; }
	public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}

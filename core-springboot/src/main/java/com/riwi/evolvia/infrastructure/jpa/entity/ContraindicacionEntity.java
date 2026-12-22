package com.riwi.evolvia.infrastructure.jpa.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "contraindicacion")
public class ContraindicacionEntity {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Integer id;

	@Column(name = "ejercicio_id", nullable = false)
	private Integer exerciseId;

	@Column(name = "limitacion_id", nullable = false)
	private Integer limitationId;

	@Column(name = "motivo", nullable = false)
	private String reason;

	public ContraindicacionEntity() {
	}

	public Integer getId() { return id; }
	public void setId(Integer id) { this.id = id; }
	public Integer getExerciseId() { return exerciseId; }
	public void setExerciseId(Integer exerciseId) { this.exerciseId = exerciseId; }
	public Integer getLimitationId() { return limitationId; }
	public void setLimitationId(Integer limitationId) { this.limitationId = limitationId; }
	public String getReason() { return reason; }
	public void setReason(String reason) { this.reason = reason; }
}

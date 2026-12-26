package com.riwi.evolvia.infrastructure.jpa.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

@Entity
@Table(name = "recomendacion_ia")
public class RecomendacionIaEntity {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Integer id;

	@Column(name = "usuario_id", nullable = false)
	private Integer userId;

	@Column(name = "entrenador_id")
	private Integer trainerId;

	@Column(name = "limitacion_id")
	private Integer limitationId;

	@Column(name = "programa_id")
	private Integer programId;

	@Column(name = "ejercicio_id", nullable = false)
	private Integer exerciseId;

	@Column(name = "accion_sugerida", nullable = false)
	private String suggestedAction;

	@Column(name = "confianza")
	private Double confidence;

	@Column(name = "estado_validacion", nullable = false, length = 30)
	private String validationStatus;

	@Column(name = "fecha_generacion", nullable = false)
	private LocalDateTime generatedAt;

	public RecomendacionIaEntity() {
	}

	public Integer getId() { return id; }
	public void setId(Integer id) { this.id = id; }
	public Integer getUserId() { return userId; }
	public void setUserId(Integer userId) { this.userId = userId; }
	public Integer getTrainerId() { return trainerId; }
	public void setTrainerId(Integer trainerId) { this.trainerId = trainerId; }
	public Integer getLimitationId() { return limitationId; }
	public void setLimitationId(Integer limitationId) { this.limitationId = limitationId; }
	public Integer getProgramId() { return programId; }
	public void setProgramId(Integer programId) { this.programId = programId; }
	public Integer getExerciseId() { return exerciseId; }
	public void setExerciseId(Integer exerciseId) { this.exerciseId = exerciseId; }
	public String getSuggestedAction() { return suggestedAction; }
	public void setSuggestedAction(String suggestedAction) { this.suggestedAction = suggestedAction; }
	public Double getConfidence() { return confidence; }
	public void setConfidence(Double confidence) { this.confidence = confidence; }
	public String getValidationStatus() { return validationStatus; }
	public void setValidationStatus(String validationStatus) { this.validationStatus = validationStatus; }
	public LocalDateTime getGeneratedAt() { return generatedAt; }
	public void setGeneratedAt(LocalDateTime generatedAt) { this.generatedAt = generatedAt; }
}

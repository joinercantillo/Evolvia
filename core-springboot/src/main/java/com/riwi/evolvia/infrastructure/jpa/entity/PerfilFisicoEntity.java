package com.riwi.evolvia.infrastructure.jpa.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "perfil_fisico")
public class PerfilFisicoEntity {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Integer id;

	@Column(name = "usuario_id", nullable = false, unique = true)
	private Integer userId;

	@Column(name = "estatura_cm")
	private Double heightCm;

	@Column(name = "peso_kg")
	private Double weightKg;

	@Column(name = "nivel_actividad", length = 100)
	private String activityLevel;

	@Column(name = "condiciones_medicas")
	private String medicalConditions;

	public PerfilFisicoEntity() {
	}

	public Integer getId() { return id; }
	public void setId(Integer id) { this.id = id; }
	public Integer getUserId() { return userId; }
	public void setUserId(Integer userId) { this.userId = userId; }
	public Double getHeightCm() { return heightCm; }
	public void setHeightCm(Double heightCm) { this.heightCm = heightCm; }
	public Double getWeightKg() { return weightKg; }
	public void setWeightKg(Double weightKg) { this.weightKg = weightKg; }
	public String getActivityLevel() { return activityLevel; }
	public void setActivityLevel(String activityLevel) { this.activityLevel = activityLevel; }
	public String getMedicalConditions() { return medicalConditions; }
	public void setMedicalConditions(String medicalConditions) { this.medicalConditions = medicalConditions; }
}


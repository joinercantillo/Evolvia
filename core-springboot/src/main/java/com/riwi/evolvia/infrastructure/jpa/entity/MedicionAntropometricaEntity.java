package com.riwi.evolvia.infrastructure.jpa.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;

@Entity
@Table(name = "medicion_antropometrica")
public class MedicionAntropometricaEntity {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Integer id;

	@Column(name = "usuario_id", nullable = false)
	private Integer userId;

	@Column(name = "fecha", nullable = false)
	private LocalDate date;

	@Column(name = "peso_kg")
	private Double weightKg;

	@Column(name = "porcentaje_grasa")
	private Double bodyFatPercentage;

	@Column(name = "circunferencia_cintura_cm")
	private Double waistCircumferenceCm;

	@Column(name = "circunferencia_cadera_cm")
	private Double hipCircumferenceCm;

	public MedicionAntropometricaEntity() {
	}

	public Integer getId() {
		return id;
	}

	public void setId(Integer id) {
		this.id = id;
	}

	public Integer getUserId() {
		return userId;
	}

	public void setUserId(Integer userId) {
		this.userId = userId;
	}

	public LocalDate getDate() {
		return date;
	}

	public void setDate(LocalDate date) {
		this.date = date;
	}

	public Double getWeightKg() {
		return weightKg;
	}

	public void setWeightKg(Double weightKg) {
		this.weightKg = weightKg;
	}

	public Double getBodyFatPercentage() {
		return bodyFatPercentage;
	}

	public void setBodyFatPercentage(Double bodyFatPercentage) {
		this.bodyFatPercentage = bodyFatPercentage;
	}

	public Double getWaistCircumferenceCm() {
		return waistCircumferenceCm;
	}

	public void setWaistCircumferenceCm(Double waistCircumferenceCm) {
		this.waistCircumferenceCm = waistCircumferenceCm;
	}

	public Double getHipCircumferenceCm() {
		return hipCircumferenceCm;
	}

	public void setHipCircumferenceCm(Double hipCircumferenceCm) {
		this.hipCircumferenceCm = hipCircumferenceCm;
	}
}

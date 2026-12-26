package com.riwi.evolvia.infrastructure.jpa.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "detalle_sesion")
public class DetalleSesionEntity {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Integer id;

	@Column(name = "sesion_id", nullable = false)
	private Integer sessionId;

	@Column(name = "ejercicio_id", nullable = false)
	private Integer exerciseId;

	@Column(name = "series", nullable = false)
	private Integer sets;

	@Column(name = "repeticiones", nullable = false)
	private Integer reps;

	@Column(name = "carga_kg")
	private Double loadKg;

	@Column(name = "descanso_seg")
	private Integer restSeconds;

	public DetalleSesionEntity() {
	}

	public Integer getId() {
		return id;
	}

	public void setId(Integer id) {
		this.id = id;
	}

	public Integer getSessionId() {
		return sessionId;
	}

	public void setSessionId(Integer sessionId) {
		this.sessionId = sessionId;
	}

	public Integer getExerciseId() {
		return exerciseId;
	}

	public void setExerciseId(Integer exerciseId) {
		this.exerciseId = exerciseId;
	}

	public Integer getSets() {
		return sets;
	}

	public void setSets(Integer sets) {
		this.sets = sets;
	}

	public Integer getReps() {
		return reps;
	}

	public void setReps(Integer reps) {
		this.reps = reps;
	}

	public Double getLoadKg() {
		return loadKg;
	}

	public void setLoadKg(Double loadKg) {
		this.loadKg = loadKg;
	}

	public Integer getRestSeconds() {
		return restSeconds;
	}

	public void setRestSeconds(Integer restSeconds) {
		this.restSeconds = restSeconds;
	}
}

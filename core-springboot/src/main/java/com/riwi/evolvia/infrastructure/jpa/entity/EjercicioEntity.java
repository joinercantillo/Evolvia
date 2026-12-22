package com.riwi.evolvia.infrastructure.jpa.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "ejercicio")
public class EjercicioEntity {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Integer id;

	@Column(name = "nombre", nullable = false, length = 150)
	private String name;

	@Column(name = "grupo_muscular", nullable = false, length = 100)
	private String muscleGroup;

	@Column(name = "nivel_dificultad", nullable = false, length = 50)
	private String difficultyLevel;

	@Column(name = "descripcion")
	private String description;

	@Column(name = "tecnica_correcta")
	private String correctTechnique;

	public EjercicioEntity() {
	}

	public Integer getId() { return id; }
	public void setId(Integer id) { this.id = id; }
	public String getName() { return name; }
	public void setName(String name) { this.name = name; }
	public String getMuscleGroup() { return muscleGroup; }
	public void setMuscleGroup(String muscleGroup) { this.muscleGroup = muscleGroup; }
	public String getDifficultyLevel() { return difficultyLevel; }
	public void setDifficultyLevel(String difficultyLevel) { this.difficultyLevel = difficultyLevel; }
	public String getDescription() { return description; }
	public void setDescription(String description) { this.description = description; }
	public String getCorrectTechnique() { return correctTechnique; }
	public void setCorrectTechnique(String correctTechnique) { this.correctTechnique = correctTechnique; }
}

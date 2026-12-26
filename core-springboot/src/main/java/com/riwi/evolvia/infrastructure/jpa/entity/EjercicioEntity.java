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

	@Column(name = "equipo", nullable = false, length = 80)
	private String equipment = "SIN_EQUIPO";

	@Column(name = "entorno", nullable = false, length = 40)
	private String environment = "CASA_SIN_EQUIPO";

	@Column(name = "media_url", length = 500)
	private String mediaUrl;

	@Column(name = "media_tipo", length = 20)
	private String mediaType;

	@Column(name = "media_alt")
	private String mediaAltText;

	@Column(name = "media_fuente", length = 150)
	private String mediaSource;

	@Column(name = "media_licencia", length = 120)
	private String mediaLicense;

	public EjercicioEntity() {
	}

	public Integer getId() {
		return id;
	}

	public void setId(Integer id) {
		this.id = id;
	}

	public String getName() {
		return name;
	}

	public void setName(String name) {
		this.name = name;
	}

	public String getMuscleGroup() {
		return muscleGroup;
	}

	public void setMuscleGroup(String muscleGroup) {
		this.muscleGroup = muscleGroup;
	}

	public String getDifficultyLevel() {
		return difficultyLevel;
	}

	public void setDifficultyLevel(String difficultyLevel) {
		this.difficultyLevel = difficultyLevel;
	}

	public String getDescription() {
		return description;
	}

	public void setDescription(String description) {
		this.description = description;
	}

	public String getCorrectTechnique() {
		return correctTechnique;
	}

	public void setCorrectTechnique(String correctTechnique) {
		this.correctTechnique = correctTechnique;
	}

	public String getEquipment() {
		return equipment;
	}

	public void setEquipment(String equipment) {
		this.equipment = equipment;
	}

	public String getEnvironment() {
		return environment;
	}

	public void setEnvironment(String environment) {
		this.environment = environment;
	}

	public String getMediaUrl() {
		return mediaUrl;
	}

	public void setMediaUrl(String mediaUrl) {
		this.mediaUrl = mediaUrl;
	}

	public String getMediaType() {
		return mediaType;
	}

	public void setMediaType(String mediaType) {
		this.mediaType = mediaType;
	}

	public String getMediaAltText() {
		return mediaAltText;
	}

	public void setMediaAltText(String mediaAltText) {
		this.mediaAltText = mediaAltText;
	}

	public String getMediaSource() {
		return mediaSource;
	}

	public void setMediaSource(String mediaSource) {
		this.mediaSource = mediaSource;
	}

	public String getMediaLicense() {
		return mediaLicense;
	}

	public void setMediaLicense(String mediaLicense) {
		this.mediaLicense = mediaLicense;
	}
}

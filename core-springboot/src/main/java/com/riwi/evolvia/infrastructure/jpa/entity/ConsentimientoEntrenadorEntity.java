package com.riwi.evolvia.infrastructure.jpa.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

@Entity
@Table(name = "consentimiento_entrenador")
public class ConsentimientoEntrenadorEntity {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Integer id;
	@Column(name = "entrenador_id", nullable = false)
	private Integer trainerId;
	@Column(name = "acepta_tratamiento_datos", nullable = false)
	private boolean acceptsDataTreatment;
	@Column(name = "fecha_consentimiento", nullable = false)
	private LocalDateTime consentDate;
	@Column(name = "url_certificado")
	private String certificateUrl;
	@Column(name = "estado_revision", nullable = false)
	private String reviewStatus;
	@Column(name = "revisado_por_id")
	private Integer reviewedBy;
	@Column(name = "fecha_revision")
	private LocalDateTime reviewDate;
	@Column(name = "motivo_revision")
	private String reviewReason;

	public ConsentimientoEntrenadorEntity() {
	}

	public Integer getId() { return id; }
	public void setId(Integer id) { this.id = id; }
	public Integer getTrainerId() { return trainerId; }
	public void setTrainerId(Integer trainerId) { this.trainerId = trainerId; }
	public boolean isAcceptsDataTreatment() { return acceptsDataTreatment; }
	public void setAcceptsDataTreatment(boolean acceptsDataTreatment) { this.acceptsDataTreatment = acceptsDataTreatment; }
	public LocalDateTime getConsentDate() { return consentDate; }
	public void setConsentDate(LocalDateTime consentDate) { this.consentDate = consentDate; }
	public String getCertificateUrl() { return certificateUrl; }
	public void setCertificateUrl(String certificateUrl) { this.certificateUrl = certificateUrl; }
	public String getReviewStatus() { return reviewStatus; }
	public void setReviewStatus(String reviewStatus) { this.reviewStatus = reviewStatus; }
	public Integer getReviewedBy() { return reviewedBy; }
	public void setReviewedBy(Integer reviewedBy) { this.reviewedBy = reviewedBy; }
	public LocalDateTime getReviewDate() { return reviewDate; }
	public void setReviewDate(LocalDateTime reviewDate) { this.reviewDate = reviewDate; }
	public String getReviewReason() { return reviewReason; }
	public void setReviewReason(String reviewReason) { this.reviewReason = reviewReason; }
}

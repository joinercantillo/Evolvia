package com.riwi.evolvia.infrastructure.jpa.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;

@Entity
@Table(name = "consentimiento_usuario")
public class ConsentimientoUsuarioEntity {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Integer id;
	@Column(name = "usuario_id", nullable = false)
	private Integer userId;
	@Column(name = "alcance", nullable = false)
	private String scope;
	@Column(name = "version", nullable = false)
	private String version;
	@Column(name = "aceptado", nullable = false)
	private boolean accepted;
	@Column(name = "fecha_consentimiento", nullable = false)
	private LocalDate consentDate;
	@Column(name = "fecha_revocacion")
	private LocalDate revokedDate;

	public ConsentimientoUsuarioEntity() {
	}

	public Integer getId() { return id; }
	public void setId(Integer id) { this.id = id; }
	public Integer getUserId() { return userId; }
	public void setUserId(Integer userId) { this.userId = userId; }
	public String getScope() { return scope; }
	public void setScope(String scope) { this.scope = scope; }
	public String getVersion() { return version; }
	public void setVersion(String version) { this.version = version; }
	public boolean isAccepted() { return accepted; }
	public void setAccepted(boolean accepted) { this.accepted = accepted; }
	public LocalDate getConsentDate() { return consentDate; }
	public void setConsentDate(LocalDate consentDate) { this.consentDate = consentDate; }
	public LocalDate getRevokedDate() { return revokedDate; }
	public void setRevokedDate(LocalDate revokedDate) { this.revokedDate = revokedDate; }
}

package com.riwi.evolvia.infrastructure.jpa.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;

@Entity
@Table(name = "objetivo")
public class ObjetivoEntity {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Integer id;

	@Column(name = "usuario_id", nullable = false)
	private Integer userId;

	@Column(name = "tipo", nullable = false, length = 100)
	private String type;

	@Column(name = "valor_meta")
	private Double targetValue;

	@Column(name = "fecha_limite")
	private LocalDate deadline;

	@Column(name = "estado", nullable = false, length = 50)
	private String status;

	public ObjetivoEntity() {
	}

	public Integer getId() { return id; }
	public void setId(Integer id) { this.id = id; }
	public Integer getUserId() { return userId; }
	public void setUserId(Integer userId) { this.userId = userId; }
	public String getType() { return type; }
	public void setType(String type) { this.type = type; }
	public Double getTargetValue() { return targetValue; }
	public void setTargetValue(Double targetValue) { this.targetValue = targetValue; }
	public LocalDate getDeadline() { return deadline; }
	public void setDeadline(LocalDate deadline) { this.deadline = deadline; }
	public String getStatus() { return status; }
	public void setStatus(String status) { this.status = status; }
}


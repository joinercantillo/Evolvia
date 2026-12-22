package com.riwi.evolvia.infrastructure.jpa.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "entrenador")
public class TrainerEntity {
	@Id
	private Integer id;

	public TrainerEntity() {
	}

	public Integer getId() { return id; }
	public void setId(Integer id) { this.id = id; }
}

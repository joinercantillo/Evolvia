package com.riwi.evolvia.infrastructure.jpa.entity;

import com.riwi.evolvia.domain.UserRole;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;

@Entity
@Table(name = "usuario")
public class UsuarioEntity {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Integer id;
	@Column(name = "nombre", nullable = false)
	private String name;
	@Column(nullable = false)
	private String email;
	@Column(name = "password_hash", nullable = false)
	private String passwordHash;
	@Enumerated(EnumType.STRING)
	@Column(name = "rol", nullable = false)
	private UserRole role;
	@Column(name = "activo", nullable = false)
	private boolean active;
	@Column(name = "fecha_nacimiento")
	private LocalDate birthDate;
	@Column(name = "genero")
	private String gender;
	@Column(name = "fecha_registro", nullable = false)
	private LocalDate registrationDate;

	public UsuarioEntity() {
	}

	public Integer getId() { return id; }
	public void setId(Integer id) { this.id = id; }
	public String getName() { return name; }
	public void setName(String name) { this.name = name; }
	public String getEmail() { return email; }
	public void setEmail(String email) { this.email = email; }
	public String getPasswordHash() { return passwordHash; }
	public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }
	public UserRole getRole() { return role; }
	public void setRole(UserRole role) { this.role = role; }
	public boolean isActive() { return active; }
	public void setActive(boolean active) { this.active = active; }
	public LocalDate getBirthDate() { return birthDate; }
	public void setBirthDate(LocalDate birthDate) { this.birthDate = birthDate; }
	public String getGender() { return gender; }
	public void setGender(String gender) { this.gender = gender; }
	public LocalDate getRegistrationDate() { return registrationDate; }
	public void setRegistrationDate(LocalDate registrationDate) { this.registrationDate = registrationDate; }
}

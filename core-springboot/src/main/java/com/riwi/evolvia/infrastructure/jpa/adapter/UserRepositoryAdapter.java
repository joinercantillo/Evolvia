package com.riwi.evolvia.infrastructure.jpa.adapter;

import com.riwi.evolvia.application.ports.output.UserRepositoryPort;
import com.riwi.evolvia.domain.User;
import com.riwi.evolvia.infrastructure.jpa.entity.UsuarioEntity;
import com.riwi.evolvia.infrastructure.jpa.repository.UsuarioJpaRepository;
import java.util.Optional;
import org.springframework.stereotype.Component;

@Component
public class UserRepositoryAdapter implements UserRepositoryPort {
	private final UsuarioJpaRepository repository;

	public UserRepositoryAdapter(UsuarioJpaRepository repository) {
		this.repository = repository;
	}

	@Override
	public Optional<User> findByEmail(String email) {
		return repository.findByEmail(email).map(this::toDomain);
	}

	@Override
	public Optional<User> findById(Integer id) {
		return repository.findById(id).map(this::toDomain);
	}

	@Override
	public boolean existsByEmail(String email) {
		return repository.existsByEmail(email);
	}

	@Override
	public User save(User user) {
		UsuarioEntity entity = user.id() != null
				? repository.findById(user.id()).orElseGet(UsuarioEntity::new)
				: new UsuarioEntity();
		entity.setName(user.name());
		entity.setEmail(user.email());
		entity.setPasswordHash(user.passwordHash());
		entity.setRole(user.role());
		entity.setActive(user.active());
		entity.setBirthDate(user.birthDate());
		entity.setGender(user.gender());
		entity.setRegistrationDate(user.registrationDate());
		return toDomain(repository.save(entity));
	}

	private User toDomain(UsuarioEntity entity) {
		return new User(
				entity.getId(),
				entity.getName(),
				entity.getEmail(),
				entity.getPasswordHash(),
				entity.getRole(),
				entity.isActive(),
				entity.getBirthDate(),
				entity.getGender(),
				entity.getRegistrationDate()
		);
	}
}

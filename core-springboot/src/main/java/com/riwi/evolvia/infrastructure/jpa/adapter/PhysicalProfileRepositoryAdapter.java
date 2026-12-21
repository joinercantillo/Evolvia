package com.riwi.evolvia.infrastructure.jpa.adapter;

import com.riwi.evolvia.application.ports.output.PhysicalProfileRepositoryPort;
import com.riwi.evolvia.domain.PhysicalProfile;
import com.riwi.evolvia.infrastructure.jpa.entity.PerfilFisicoEntity;
import com.riwi.evolvia.infrastructure.jpa.repository.PerfilFisicoJpaRepository;
import java.util.Optional;
import org.springframework.stereotype.Component;

@Component
public class PhysicalProfileRepositoryAdapter implements PhysicalProfileRepositoryPort {
	private final PerfilFisicoJpaRepository repository;

	public PhysicalProfileRepositoryAdapter(PerfilFisicoJpaRepository repository) {
		this.repository = repository;
	}

	@Override
	public Optional<PhysicalProfile> findByUserId(Integer userId) {
		return repository.findByUserId(userId).map(this::toDomain);
	}

	@Override
	public PhysicalProfile save(PhysicalProfile profile) {
		PerfilFisicoEntity entity = profile.id() != null
				? repository.findById(profile.id()).orElseGet(PerfilFisicoEntity::new)
				: repository.findByUserId(profile.userId()).orElseGet(PerfilFisicoEntity::new);
		entity.setUserId(profile.userId());
		entity.setHeightCm(profile.heightCm());
		entity.setWeightKg(profile.weightKg());
		entity.setActivityLevel(profile.activityLevel());
		entity.setMedicalConditions(profile.medicalConditions());
		return toDomain(repository.save(entity));
	}

	private PhysicalProfile toDomain(PerfilFisicoEntity entity) {
		return new PhysicalProfile(
				entity.getId(),
				entity.getUserId(),
				entity.getHeightCm(),
				entity.getWeightKg(),
				entity.getActivityLevel(),
				entity.getMedicalConditions()
		);
	}
}


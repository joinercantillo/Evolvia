package com.riwi.evolvia.infrastructure.jpa.adapter;

import com.riwi.evolvia.application.ports.output.ContraindicationRepositoryPort;
import com.riwi.evolvia.domain.Contraindication;
import com.riwi.evolvia.infrastructure.jpa.entity.ContraindicacionEntity;
import com.riwi.evolvia.infrastructure.jpa.repository.ContraindicacionJpaRepository;
import java.util.Collection;
import java.util.List;
import org.springframework.stereotype.Component;

@Component
public class ContraindicationRepositoryAdapter implements ContraindicationRepositoryPort {
	private final ContraindicacionJpaRepository repository;

	public ContraindicationRepositoryAdapter(ContraindicacionJpaRepository repository) {
		this.repository = repository;
	}

	@Override
	public Contraindication save(Contraindication contraindication) {
		ContraindicacionEntity entity = new ContraindicacionEntity();
		entity.setExerciseId(contraindication.exerciseId());
		entity.setLimitationId(contraindication.limitationId());
		entity.setReason(contraindication.reason());
		return toDomain(repository.save(entity));
	}

	@Override
	public boolean existsByExerciseIdAndLimitationId(Integer exerciseId, Integer limitationId) {
		return repository.existsByExerciseIdAndLimitationId(exerciseId, limitationId);
	}

	@Override
	public List<Contraindication> findByLimitationIds(Collection<Integer> limitationIds) {
		if (limitationIds == null || limitationIds.isEmpty()) {
			return List.of();
		}
		return repository.findByLimitationIdInOrderByIdAsc(limitationIds).stream()
				.map(this::toDomain)
				.toList();
	}

	@Override
	public List<Contraindication> findAllFiltered(Integer limitationId, Integer exerciseId) {
		List<ContraindicacionEntity> entities;
		if (limitationId != null && exerciseId != null) {
			entities = repository.findByLimitationIdAndExerciseIdOrderByIdAsc(limitationId, exerciseId);
		} else if (limitationId != null) {
			entities = repository.findByLimitationIdOrderByIdAsc(limitationId);
		} else if (exerciseId != null) {
			entities = repository.findByExerciseIdOrderByIdAsc(exerciseId);
		} else {
			entities = repository.findAllByOrderByIdAsc();
		}
		return entities.stream().map(this::toDomain).toList();
	}

	private Contraindication toDomain(ContraindicacionEntity entity) {
		return new Contraindication(
				entity.getId(),
				entity.getExerciseId(),
				entity.getLimitationId(),
				entity.getReason()
		);
	}
}

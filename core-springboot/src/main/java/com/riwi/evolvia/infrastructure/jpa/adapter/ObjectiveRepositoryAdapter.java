package com.riwi.evolvia.infrastructure.jpa.adapter;

import com.riwi.evolvia.application.ports.output.ObjectiveRepositoryPort;
import com.riwi.evolvia.domain.Objective;
import com.riwi.evolvia.infrastructure.jpa.entity.ObjetivoEntity;
import com.riwi.evolvia.infrastructure.jpa.repository.ObjetivoJpaRepository;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Component;

@Component
public class ObjectiveRepositoryAdapter implements ObjectiveRepositoryPort {
	private final ObjetivoJpaRepository repository;

	public ObjectiveRepositoryAdapter(ObjetivoJpaRepository repository) {
		this.repository = repository;
	}

	@Override
	public List<Objective> findByUserId(Integer userId) {
		return repository.findByUserIdOrderByIdAsc(userId).stream()
				.map(this::toDomain)
				.toList();
	}

	@Override
	public Optional<Objective> findById(Integer id) {
		return repository.findById(id).map(this::toDomain);
	}

	@Override
	public Objective save(Objective objective) {
		ObjetivoEntity entity = objective.id() != null
				? repository.findById(objective.id()).orElseGet(ObjetivoEntity::new)
				: new ObjetivoEntity();
		entity.setUserId(objective.userId());
		entity.setType(objective.type());
		entity.setTargetValue(objective.targetValue());
		entity.setDeadline(objective.deadline());
		entity.setStatus(objective.status());
		return toDomain(repository.save(entity));
	}

	@Override
	public void deleteById(Integer id) {
		repository.deleteById(id);
	}

	private Objective toDomain(ObjetivoEntity entity) {
		return new Objective(
				entity.getId(),
				entity.getUserId(),
				entity.getType(),
				entity.getTargetValue(),
				entity.getDeadline(),
				entity.getStatus()
		);
	}
}


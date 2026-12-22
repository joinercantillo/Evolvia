package com.riwi.evolvia.infrastructure.jpa.adapter;

import com.riwi.evolvia.application.ports.output.LimitationRepositoryPort;
import com.riwi.evolvia.domain.Limitation;
import com.riwi.evolvia.domain.LimitationStatus;
import com.riwi.evolvia.infrastructure.jpa.entity.LimitacionEntity;
import com.riwi.evolvia.infrastructure.jpa.repository.LimitacionJpaRepository;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Component;

@Component
public class LimitationRepositoryAdapter implements LimitationRepositoryPort {
	private final LimitacionJpaRepository repository;

	public LimitationRepositoryAdapter(LimitacionJpaRepository repository) {
		this.repository = repository;
	}

	@Override
	public Limitation save(Limitation limitation) {
		LimitacionEntity entity = limitation.id() == null
				? new LimitacionEntity()
				: repository.findById(limitation.id()).orElseGet(LimitacionEntity::new);
		entity.setUserId(limitation.userId());
		entity.setBodyZone(limitation.bodyZone());
		entity.setDescription(limitation.description());
		entity.setSeverity(limitation.severity());
		entity.setStatus(limitation.status());
		entity.setReportDate(limitation.reportDate());
		entity.setUpdatedAt(limitation.updatedAt());
		return toDomain(repository.save(entity));
	}

	@Override
	public Optional<Limitation> findById(Integer id) {
		return repository.findById(id).map(this::toDomain);
	}

	@Override
	public List<Limitation> findByUserId(Integer userId) {
		return repository.findByUserIdOrderByIdAsc(userId).stream()
				.map(this::toDomain)
				.toList();
	}

	@Override
	public List<Limitation> findByUserIdAndStatus(Integer userId, LimitationStatus status) {
		return repository.findByUserIdAndStatusOrderByIdAsc(userId, status).stream()
				.map(this::toDomain)
				.toList();
	}

	private Limitation toDomain(LimitacionEntity entity) {
		return new Limitation(
				entity.getId(),
				entity.getUserId(),
				entity.getBodyZone(),
				entity.getDescription(),
				entity.getSeverity(),
				entity.getStatus(),
				entity.getReportDate(),
				entity.getUpdatedAt()
		);
	}
}

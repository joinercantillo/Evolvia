package com.riwi.evolvia.infrastructure.jpa.adapter;

import com.riwi.evolvia.application.ports.output.ProgressRecordRepositoryPort;
import com.riwi.evolvia.domain.ProgressRecord;
import com.riwi.evolvia.infrastructure.jpa.entity.RegistroProgresoEntity;
import com.riwi.evolvia.infrastructure.jpa.repository.RegistroProgresoJpaRepository;
import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Component;

@Component
public class ProgressRecordRepositoryAdapter implements ProgressRecordRepositoryPort {
	private final RegistroProgresoJpaRepository repository;

	public ProgressRecordRepositoryAdapter(RegistroProgresoJpaRepository repository) {
		this.repository = repository;
	}

	@Override
	public List<ProgressRecord> saveAll(List<ProgressRecord> records) {
		List<RegistroProgresoEntity> entities = records.stream().map(record -> {
			RegistroProgresoEntity entity = new RegistroProgresoEntity();
			entity.setUserId(record.userId());
			entity.setMeasurementId(record.measurementId());
			entity.setDate(record.date());
			entity.setIndicator(record.indicator());
			entity.setValue(record.value());
			return entity;
		}).toList();
		return repository.saveAll(entities).stream().map(this::toDomain).toList();
	}

	@Override
	public List<ProgressRecord> findByMeasurementId(Integer measurementId) {
		return repository.findByMeasurementIdOrderByIdAsc(measurementId).stream()
				.map(this::toDomain)
				.toList();
	}

	@Override
	public List<ProgressRecord> findByUserIdFiltered(
			Integer userId,
			LocalDate from,
			LocalDate to,
			String indicator
	) {
		List<RegistroProgresoEntity> entities;
		if (indicator != null) {
			if (from != null && to != null) {
				entities = repository.findByUserIdAndIndicatorAndDateBetweenOrderByDateAscIdAsc(
						userId, indicator, from, to
				);
			} else if (from != null) {
				entities = repository.findByUserIdAndIndicatorAndDateGreaterThanEqualOrderByDateAscIdAsc(
						userId, indicator, from
				);
			} else if (to != null) {
				entities = repository.findByUserIdAndIndicatorAndDateLessThanEqualOrderByDateAscIdAsc(
						userId, indicator, to
				);
			} else {
				entities = repository.findByUserIdAndIndicatorOrderByDateAscIdAsc(userId, indicator);
			}
		} else {
			if (from != null && to != null) {
				entities = repository.findByUserIdAndDateBetweenOrderByDateAscIdAsc(userId, from, to);
			} else if (from != null) {
				entities = repository.findByUserIdAndDateGreaterThanEqualOrderByDateAscIdAsc(userId, from);
			} else if (to != null) {
				entities = repository.findByUserIdAndDateLessThanEqualOrderByDateAscIdAsc(userId, to);
			} else {
				entities = repository.findByUserIdOrderByDateAscIdAsc(userId);
			}
		}
		return entities.stream().map(this::toDomain).toList();
	}

	private ProgressRecord toDomain(RegistroProgresoEntity entity) {
		return new ProgressRecord(
				entity.getId(),
				entity.getUserId(),
				entity.getMeasurementId(),
				entity.getDate(),
				entity.getIndicator(),
				entity.getValue()
		);
	}
}

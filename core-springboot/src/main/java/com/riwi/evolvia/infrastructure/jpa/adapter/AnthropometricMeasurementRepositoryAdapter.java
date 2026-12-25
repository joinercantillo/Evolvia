package com.riwi.evolvia.infrastructure.jpa.adapter;

import com.riwi.evolvia.application.ports.output.AnthropometricMeasurementRepositoryPort;
import com.riwi.evolvia.domain.AnthropometricMeasurement;
import com.riwi.evolvia.infrastructure.jpa.entity.MedicionAntropometricaEntity;
import com.riwi.evolvia.infrastructure.jpa.repository.MedicionAntropometricaJpaRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Component;

@Component
public class AnthropometricMeasurementRepositoryAdapter implements AnthropometricMeasurementRepositoryPort {
	private final MedicionAntropometricaJpaRepository repository;

	public AnthropometricMeasurementRepositoryAdapter(MedicionAntropometricaJpaRepository repository) {
		this.repository = repository;
	}

	@Override
	public AnthropometricMeasurement save(AnthropometricMeasurement measurement) {
		MedicionAntropometricaEntity entity = new MedicionAntropometricaEntity();
		entity.setUserId(measurement.userId());
		entity.setDate(measurement.date());
		entity.setWeightKg(measurement.weightKg());
		entity.setBodyFatPercentage(measurement.bodyFatPercentage());
		entity.setWaistCircumferenceCm(measurement.waistCircumferenceCm());
		entity.setHipCircumferenceCm(measurement.hipCircumferenceCm());
		return toDomain(repository.save(entity));
	}

	@Override
	public List<AnthropometricMeasurement> findByUserIdAndDateRange(Integer userId, LocalDate from, LocalDate to) {
		List<MedicionAntropometricaEntity> entities;
		if (from != null && to != null) {
			entities = repository.findByUserIdAndDateBetweenOrderByDateAscIdAsc(userId, from, to);
		} else if (from != null) {
			entities = repository.findByUserIdAndDateGreaterThanEqualOrderByDateAscIdAsc(userId, from);
		} else if (to != null) {
			entities = repository.findByUserIdAndDateLessThanEqualOrderByDateAscIdAsc(userId, to);
		} else {
			entities = repository.findByUserIdOrderByDateAscIdAsc(userId);
		}
		return entities.stream().map(this::toDomain).toList();
	}

	@Override
	public Optional<AnthropometricMeasurement> findLatestByUserId(Integer userId) {
		return repository.findFirstByUserIdOrderByDateDescIdDesc(userId).map(this::toDomain);
	}

	private AnthropometricMeasurement toDomain(MedicionAntropometricaEntity entity) {
		return new AnthropometricMeasurement(
				entity.getId(),
				entity.getUserId(),
				entity.getDate(),
				entity.getWeightKg(),
				entity.getBodyFatPercentage(),
				entity.getWaistCircumferenceCm(),
				entity.getHipCircumferenceCm()
		);
	}
}

package com.riwi.evolvia.infrastructure.jpa.adapter;

import com.riwi.evolvia.application.ports.output.ExerciseRepositoryPort;
import com.riwi.evolvia.domain.Exercise;
import com.riwi.evolvia.infrastructure.jpa.entity.EjercicioEntity;
import com.riwi.evolvia.infrastructure.jpa.repository.EjercicioJpaRepository;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Component;

@Component
public class ExerciseRepositoryAdapter implements ExerciseRepositoryPort {
	private final EjercicioJpaRepository repository;

	public ExerciseRepositoryAdapter(EjercicioJpaRepository repository) {
		this.repository = repository;
	}

	@Override
	public List<Exercise> findAll() {
		return repository.findAllByOrderByIdAsc().stream()
				.map(this::toDomain)
				.toList();
	}

	@Override
	public Optional<Exercise> findById(Integer id) {
		return repository.findById(id).map(this::toDomain);
	}

	private Exercise toDomain(EjercicioEntity entity) {
		return new Exercise(
				entity.getId(),
				entity.getName(),
				entity.getMuscleGroup(),
				entity.getDifficultyLevel(),
				entity.getDescription(),
				entity.getCorrectTechnique(),
				entity.getEquipment(),
				entity.getEnvironment(),
				entity.getMediaUrl(),
				entity.getMediaType(),
				entity.getMediaAltText(),
				entity.getMediaSource(),
				entity.getMediaLicense()
		);
	}
}

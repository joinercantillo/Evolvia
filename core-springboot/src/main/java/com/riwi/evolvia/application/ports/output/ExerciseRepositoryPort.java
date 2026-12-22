package com.riwi.evolvia.application.ports.output;

import com.riwi.evolvia.domain.Exercise;
import java.util.List;
import java.util.Optional;

public interface ExerciseRepositoryPort {
	List<Exercise> findAll();

	Optional<Exercise> findById(Integer id);
}

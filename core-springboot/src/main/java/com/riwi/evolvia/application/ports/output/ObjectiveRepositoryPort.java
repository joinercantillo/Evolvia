package com.riwi.evolvia.application.ports.output;

import com.riwi.evolvia.domain.Objective;
import java.util.List;
import java.util.Optional;

public interface ObjectiveRepositoryPort {
	List<Objective> findByUserId(Integer userId);

	Optional<Objective> findById(Integer id);

	Objective save(Objective objective);

	void deleteById(Integer id);
}


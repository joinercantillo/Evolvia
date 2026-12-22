package com.riwi.evolvia.application.ports.output;

import com.riwi.evolvia.domain.Contraindication;
import java.util.Collection;
import java.util.List;

public interface ContraindicationRepositoryPort {
	Contraindication save(Contraindication contraindication);

	boolean existsByExerciseIdAndLimitationId(Integer exerciseId, Integer limitationId);

	List<Contraindication> findByLimitationIds(Collection<Integer> limitationIds);

	List<Contraindication> findAllFiltered(Integer limitationId, Integer exerciseId);
}

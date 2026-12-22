package com.riwi.evolvia.application.ports.output;

import com.riwi.evolvia.domain.Limitation;
import com.riwi.evolvia.domain.LimitationStatus;
import java.util.List;
import java.util.Optional;

public interface LimitationRepositoryPort {
	Limitation save(Limitation limitation);

	Optional<Limitation> findById(Integer id);

	List<Limitation> findByUserId(Integer userId);

	List<Limitation> findByUserIdAndStatus(Integer userId, LimitationStatus status);
}

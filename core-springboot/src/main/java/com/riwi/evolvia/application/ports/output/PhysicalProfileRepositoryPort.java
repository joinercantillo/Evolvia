package com.riwi.evolvia.application.ports.output;

import com.riwi.evolvia.domain.PhysicalProfile;
import java.util.Optional;

public interface PhysicalProfileRepositoryPort {
	Optional<PhysicalProfile> findByUserId(Integer userId);

	PhysicalProfile save(PhysicalProfile profile);
}


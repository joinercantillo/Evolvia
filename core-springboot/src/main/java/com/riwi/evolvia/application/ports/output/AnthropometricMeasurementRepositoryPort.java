package com.riwi.evolvia.application.ports.output;

import com.riwi.evolvia.domain.AnthropometricMeasurement;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface AnthropometricMeasurementRepositoryPort {
	AnthropometricMeasurement save(AnthropometricMeasurement measurement);

	List<AnthropometricMeasurement> findByUserIdAndDateRange(Integer userId, LocalDate from, LocalDate to);

	Optional<AnthropometricMeasurement> findLatestByUserId(Integer userId);
}

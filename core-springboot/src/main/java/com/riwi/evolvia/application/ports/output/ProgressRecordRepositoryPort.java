package com.riwi.evolvia.application.ports.output;

import com.riwi.evolvia.domain.ProgressRecord;
import java.time.LocalDate;
import java.util.List;

public interface ProgressRecordRepositoryPort {
	List<ProgressRecord> saveAll(List<ProgressRecord> records);

	List<ProgressRecord> findByMeasurementId(Integer measurementId);

	List<ProgressRecord> findByUserIdFiltered(
			Integer userId,
			LocalDate from,
			LocalDate to,
			String indicator
	);
}

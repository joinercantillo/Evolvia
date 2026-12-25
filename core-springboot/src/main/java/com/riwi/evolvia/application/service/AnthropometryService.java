package com.riwi.evolvia.application.service;

import com.riwi.evolvia.application.ports.input.AnthropometryUseCases;
import com.riwi.evolvia.application.ports.output.AnthropometricMeasurementRepositoryPort;
import com.riwi.evolvia.application.ports.output.ProgressRecordRepositoryPort;
import com.riwi.evolvia.application.ports.output.UserRepositoryPort;
import com.riwi.evolvia.application.service.DomainExceptions.BadRequestException;
import com.riwi.evolvia.application.service.DomainExceptions.ForbiddenException;
import com.riwi.evolvia.application.service.DomainExceptions.NotFoundException;
import com.riwi.evolvia.domain.AnthropometricMeasurement;
import com.riwi.evolvia.domain.ProgressIndicator;
import com.riwi.evolvia.domain.ProgressRecord;
import com.riwi.evolvia.domain.UserRole;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AnthropometryService implements AnthropometryUseCases {
	public static final double MIN_WEIGHT_KG = 10.0;
	public static final double MAX_WEIGHT_KG = 500.0;
	public static final double MIN_BODY_FAT_PERCENT = 0.0;
	public static final double MAX_BODY_FAT_PERCENT = 100.0;
	public static final double MIN_CIRCUMFERENCE_CM = 20.0;
	public static final double MAX_CIRCUMFERENCE_CM = 300.0;

	private final AnthropometricMeasurementRepositoryPort measurementRepository;
	private final ProgressRecordRepositoryPort progressRepository;
	private final UserRepositoryPort userRepository;

	public AnthropometryService(
			AnthropometricMeasurementRepositoryPort measurementRepository,
			ProgressRecordRepositoryPort progressRepository,
			UserRepositoryPort userRepository
	) {
		this.measurementRepository = measurementRepository;
		this.progressRepository = progressRepository;
		this.userRepository = userRepository;
	}

	@Override
	@Transactional
	public MeasurementWithProgress createMeasurement(
			ActorContext actor,
			Integer targetUserId,
			CreateMeasurementCommand command
	) {
		validateActor(actor);
		authorizeWrite(actor, targetUserId);
		ensureUserExists(targetUserId);

		if (command == null) {
			throw new BadRequestException("Datos de medición requeridos");
		}
		LocalDate date = validateMeasurementDate(command.date());
		validateAtLeastOneMeasure(command);

		Double weightKg = validateRange(
				command.weightKg(), MIN_WEIGHT_KG, MAX_WEIGHT_KG, "peso_kg", "kg"
		);
		Double bodyFat = validateRange(
				command.bodyFatPercentage(), MIN_BODY_FAT_PERCENT, MAX_BODY_FAT_PERCENT, "porcentaje_grasa", "%"
		);
		Double waistCm = validateRange(
				command.waistCircumferenceCm(), MIN_CIRCUMFERENCE_CM, MAX_CIRCUMFERENCE_CM,
				"circunferencia_cintura_cm", "cm"
		);
		Double hipCm = validateRange(
				command.hipCircumferenceCm(), MIN_CIRCUMFERENCE_CM, MAX_CIRCUMFERENCE_CM,
				"circunferencia_cadera_cm", "cm"
		);

		AnthropometricMeasurement saved = measurementRepository.save(new AnthropometricMeasurement(
				null,
				targetUserId,
				date,
				weightKg,
				bodyFat,
				waistCm,
				hipCm
		));

		List<ProgressRecord> progressToSave = buildProgressRecords(saved);
		List<ProgressRecord> savedProgress = progressToSave.isEmpty()
				? List.of()
				: progressRepository.saveAll(progressToSave);

		return new MeasurementWithProgress(saved, savedProgress);
	}

	@Override
	@Transactional(readOnly = true)
	public MeasurementHistoryResult listMeasurements(
			ActorContext actor,
			Integer targetUserId,
			LocalDate from,
			LocalDate to
	) {
		validateActor(actor);
		authorizeRead(actor, targetUserId);
		ensureUserExists(targetUserId);
		validateDateRange(from, to);

		List<AnthropometricMeasurement> items = measurementRepository.findByUserIdAndDateRange(
				targetUserId, from, to
		);
		return new MeasurementHistoryResult(targetUserId, from, to, items);
	}

	@Override
	@Transactional(readOnly = true)
	public LatestMeasurementResult getLatestMeasurement(ActorContext actor, Integer targetUserId) {
		validateActor(actor);
		authorizeRead(actor, targetUserId);
		ensureUserExists(targetUserId);

		Optional<AnthropometricMeasurement> latestOpt = measurementRepository.findLatestByUserId(targetUserId);
		if (latestOpt.isEmpty()) {
			return new LatestMeasurementResult(targetUserId, null);
		}
		AnthropometricMeasurement latest = latestOpt.get();
		List<ProgressRecord> progress = progressRepository.findByMeasurementId(latest.id());
		return new LatestMeasurementResult(targetUserId, new MeasurementWithProgress(latest, progress));
	}

	@Override
	@Transactional(readOnly = true)
	public ProgressHistoryResult listProgress(
			ActorContext actor,
			Integer targetUserId,
			LocalDate from,
			LocalDate to,
			String indicator
	) {
		validateActor(actor);
		authorizeRead(actor, targetUserId);
		ensureUserExists(targetUserId);
		validateDateRange(from, to);

		String normalizedIndicator = null;
		if (indicator != null && !indicator.isBlank()) {
			ProgressIndicator parsed = ProgressIndicator.tryParse(indicator)
					.orElseThrow(() -> new BadRequestException("Indicador de progreso inválido"));
			normalizedIndicator = parsed.code();
		}

		List<ProgressRecord> items = progressRepository.findByUserIdFiltered(
				targetUserId, from, to, normalizedIndicator
		);
		return new ProgressHistoryResult(targetUserId, from, to, normalizedIndicator, items);
	}

	private List<ProgressRecord> buildProgressRecords(AnthropometricMeasurement m) {
		List<ProgressRecord> records = new ArrayList<>();
		if (m.weightKg() != null) {
			records.add(new ProgressRecord(
					null, m.userId(), m.id(), m.date(), ProgressIndicator.PESO_KG.code(), m.weightKg()
			));
		}
		if (m.bodyFatPercentage() != null) {
			records.add(new ProgressRecord(
					null, m.userId(), m.id(), m.date(),
					ProgressIndicator.PORCENTAJE_GRASA.code(), m.bodyFatPercentage()
			));
		}
		if (m.waistCircumferenceCm() != null) {
			records.add(new ProgressRecord(
					null, m.userId(), m.id(), m.date(),
					ProgressIndicator.CIRCUNFERENCIA_CINTURA_CM.code(), m.waistCircumferenceCm()
			));
		}
		if (m.hipCircumferenceCm() != null) {
			records.add(new ProgressRecord(
					null, m.userId(), m.id(), m.date(),
					ProgressIndicator.CIRCUNFERENCIA_CADERA_CM.code(), m.hipCircumferenceCm()
			));
		}
		Double whr = m.waistToHipRatio();
		if (whr != null) {
			records.add(new ProgressRecord(
					null, m.userId(), m.id(), m.date(),
					ProgressIndicator.RELACION_CINTURA_CADERA.code(), whr
			));
		}
		return records;
	}

	private void validateActor(ActorContext actor) {
		if (actor == null || actor.userId() == null || actor.userId() <= 0 || actor.role() == null) {
			throw new BadRequestException("Contexto de actor inválido");
		}
	}

	private void authorizeWrite(ActorContext actor, Integer targetUserId) {
		if (targetUserId == null || targetUserId <= 0) {
			throw new BadRequestException("Usuario objetivo inválido");
		}
		boolean allowed = actor.role() == UserRole.ADMIN
				|| (actor.role() == UserRole.ATLETA && actor.userId().equals(targetUserId));
		if (!allowed) {
			throw new ForbiddenException("No tiene permisos para registrar mediciones de este usuario");
		}
	}

	private void authorizeRead(ActorContext actor, Integer targetUserId) {
		if (targetUserId == null || targetUserId <= 0) {
			throw new BadRequestException("Usuario objetivo inválido");
		}
		boolean allowed = actor.role() == UserRole.ADMIN
				|| actor.role() == UserRole.ENTRENADOR
				|| (actor.role() == UserRole.ATLETA && actor.userId().equals(targetUserId));
		if (!allowed) {
			throw new ForbiddenException("No tiene permisos para consultar mediciones de este usuario");
		}
	}

	private void ensureUserExists(Integer userId) {
		userRepository.findById(userId)
				.orElseThrow(() -> new NotFoundException("Usuario no encontrado"));
	}

	private LocalDate validateMeasurementDate(LocalDate date) {
		if (date == null) {
			throw new BadRequestException("La fecha de la medición es obligatoria");
		}
		if (date.isAfter(LocalDate.now())) {
			throw new BadRequestException("La fecha de la medición no puede ser futura");
		}
		return date;
	}

	private void validateAtLeastOneMeasure(CreateMeasurementCommand command) {
		if (command.weightKg() == null
				&& command.bodyFatPercentage() == null
				&& command.waistCircumferenceCm() == null
				&& command.hipCircumferenceCm() == null) {
			throw new BadRequestException("Debes registrar al menos una medida antropométrica");
		}
	}

	private Double validateRange(Double value, double min, double max, String field, String unit) {
		if (value == null) {
			return null;
		}
		if (value.isNaN() || value.isInfinite() || value < min || value > max) {
			throw new BadRequestException(
					"Valor fuera de rango para " + field + " (" + min + " a " + max + " " + unit + ")"
			);
		}
		return value;
	}

	private void validateDateRange(LocalDate from, LocalDate to) {
		if (from != null && to != null && from.isAfter(to)) {
			throw new BadRequestException("La fecha inicial (from) no puede ser posterior a la fecha final (to)");
		}
	}
}

package com.riwi.evolvia.infrastructure.web.controller;

import com.riwi.evolvia.application.ports.input.AnthropometryUseCases;
import com.riwi.evolvia.application.ports.input.AnthropometryUseCases.ActorContext;
import com.riwi.evolvia.application.ports.input.AnthropometryUseCases.CreateMeasurementCommand;
import com.riwi.evolvia.application.ports.input.AnthropometryUseCases.LatestMeasurementResult;
import com.riwi.evolvia.application.ports.input.AnthropometryUseCases.MeasurementHistoryResult;
import com.riwi.evolvia.application.ports.input.AnthropometryUseCases.MeasurementWithProgress;
import com.riwi.evolvia.application.ports.input.AnthropometryUseCases.ProgressHistoryResult;
import com.riwi.evolvia.application.service.DomainExceptions.BadRequestException;
import com.riwi.evolvia.domain.AnthropometricMeasurement;
import com.riwi.evolvia.domain.ProgressRecord;
import com.riwi.evolvia.domain.UserRole;
import com.riwi.evolvia.infrastructure.web.dto.AnthropometryDtos.CreateMeasurementRequest;
import com.riwi.evolvia.infrastructure.web.dto.AnthropometryDtos.LatestMeasurementResponse;
import com.riwi.evolvia.infrastructure.web.dto.AnthropometryDtos.MeasurementListResponse;
import com.riwi.evolvia.infrastructure.web.dto.AnthropometryDtos.MeasurementResponse;
import com.riwi.evolvia.infrastructure.web.dto.AnthropometryDtos.ProgressRecordListResponse;
import com.riwi.evolvia.infrastructure.web.dto.AnthropometryDtos.ProgressRecordResponse;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/internal/users/{userId}/measurements")
public class AnthropometryController {
	public static final String HEADER_ACTOR_USER_ID = "X-Actor-User-Id";
	public static final String HEADER_ACTOR_ROLE = "X-Actor-Role";

	private final AnthropometryUseCases useCases;

	public AnthropometryController(AnthropometryUseCases useCases) {
		this.useCases = useCases;
	}

	@PostMapping
	public ResponseEntity<MeasurementResponse> createMeasurement(
			@RequestHeader(HEADER_ACTOR_USER_ID) String actorUserId,
			@RequestHeader(HEADER_ACTOR_ROLE) String actorRole,
			@PathVariable Integer userId,
			@Valid @RequestBody CreateMeasurementRequest request
	) {
		ActorContext actor = resolveActor(actorUserId, actorRole);
		MeasurementWithProgress result = useCases.createMeasurement(
				actor,
				userId,
				new CreateMeasurementCommand(
						request.date(),
						request.weightKg(),
						request.bodyFatPercentage(),
						request.waistCircumferenceCm(),
						request.hipCircumferenceCm()
				)
		);
		return ResponseEntity.status(HttpStatus.CREATED).body(
				toMeasurementResponse(result.measurement(), result.progressRecords())
		);
	}

	@GetMapping
	public MeasurementListResponse listMeasurements(
			@RequestHeader(HEADER_ACTOR_USER_ID) String actorUserId,
			@RequestHeader(HEADER_ACTOR_ROLE) String actorRole,
			@PathVariable Integer userId,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to
	) {
		ActorContext actor = resolveActor(actorUserId, actorRole);
		MeasurementHistoryResult result = useCases.listMeasurements(actor, userId, from, to);
		List<MeasurementResponse> items = result.items().stream()
				.map(item -> toMeasurementResponse(item, List.of()))
				.toList();
		return new MeasurementListResponse(result.userId(), result.from(), result.to(), items.size(), items);
	}

	@GetMapping("/latest")
	public LatestMeasurementResponse getLatestMeasurement(
			@RequestHeader(HEADER_ACTOR_USER_ID) String actorUserId,
			@RequestHeader(HEADER_ACTOR_ROLE) String actorRole,
			@PathVariable Integer userId
	) {
		ActorContext actor = resolveActor(actorUserId, actorRole);
		LatestMeasurementResult result = useCases.getLatestMeasurement(actor, userId);
		MeasurementResponse response = result.latest() == null
				? null
				: toMeasurementResponse(result.latest().measurement(), result.latest().progressRecords());
		return new LatestMeasurementResponse(result.userId(), response);
	}

	@GetMapping("/progress")
	public ProgressRecordListResponse listProgress(
			@RequestHeader(HEADER_ACTOR_USER_ID) String actorUserId,
			@RequestHeader(HEADER_ACTOR_ROLE) String actorRole,
			@PathVariable Integer userId,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
			@RequestParam(required = false) String indicator
	) {
		ActorContext actor = resolveActor(actorUserId, actorRole);
		ProgressHistoryResult result = useCases.listProgress(actor, userId, from, to, indicator);
		List<ProgressRecordResponse> items = result.items().stream()
				.map(this::toProgressResponse)
				.toList();
		return new ProgressRecordListResponse(
				result.userId(),
				result.from(),
				result.to(),
				result.indicator(),
				items.size(),
				items
		);
	}

	private ActorContext resolveActor(String rawActorUserId, String rawActorRole) {
		if (rawActorUserId == null || rawActorUserId.isBlank() || rawActorRole == null || rawActorRole.isBlank()) {
			throw new BadRequestException("Cabeceras de actor obligatorias");
		}
		int parsedUserId;
		try {
			parsedUserId = Integer.parseInt(rawActorUserId.trim());
		} catch (NumberFormatException ex) {
			throw new BadRequestException("X-Actor-User-Id inválido");
		}
		if (parsedUserId <= 0) {
			throw new BadRequestException("X-Actor-User-Id inválido");
		}
		UserRole parsedRole;
		try {
			parsedRole = UserRole.valueOf(rawActorRole.trim().toUpperCase(Locale.ROOT));
		} catch (IllegalArgumentException ex) {
			throw new BadRequestException("X-Actor-Role inválido");
		}
		return new ActorContext(parsedUserId, parsedRole);
	}

	private MeasurementResponse toMeasurementResponse(
			AnthropometricMeasurement measurement,
			List<ProgressRecord> progressRecords
	) {
		List<ProgressRecordResponse> progress = progressRecords.stream()
				.map(this::toProgressResponse)
				.toList();
		return new MeasurementResponse(
				measurement.id(),
				measurement.userId(),
				measurement.date(),
				measurement.weightKg(),
				measurement.bodyFatPercentage(),
				measurement.waistCircumferenceCm(),
				measurement.hipCircumferenceCm(),
				measurement.waistToHipRatio(),
				progress
		);
	}

	private ProgressRecordResponse toProgressResponse(ProgressRecord record) {
		return new ProgressRecordResponse(
				record.id(),
				record.measurementId(),
				record.date(),
				record.indicator(),
				record.value()
		);
	}
}

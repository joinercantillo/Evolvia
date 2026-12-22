package com.riwi.evolvia.application.service;

import com.riwi.evolvia.application.ports.input.PrivacyUseCases;
import com.riwi.evolvia.application.ports.output.ObjectiveRepositoryPort;
import com.riwi.evolvia.application.ports.output.PhysicalProfileRepositoryPort;
import com.riwi.evolvia.application.ports.output.PrivacyRepositoryPort;
import com.riwi.evolvia.application.ports.output.UserRepositoryPort;
import com.riwi.evolvia.application.service.AuthExceptions.BadRequestException;
import com.riwi.evolvia.application.service.AuthExceptions.ConflictException;
import com.riwi.evolvia.application.service.ProfileExceptions.ForbiddenException;
import com.riwi.evolvia.application.service.ProfileExceptions.NotFoundException;
import com.riwi.evolvia.domain.PhysicalProfile;
import com.riwi.evolvia.domain.Privacy;
import com.riwi.evolvia.domain.User;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PrivacyService implements PrivacyUseCases {
	private static final Set<String> CONSENT_SCOPES = Set.of("AVISO_PRIVACIDAD", "DATOS_SENSIBLES", "IA_EXTERNA");
	private static final Set<String> REVIEW_STATUSES = Set.of("PENDIENTE", "APROBADO", "RECHAZADO");

	private final PrivacyRepositoryPort privacy;
	private final UserRepositoryPort users;
	private final PhysicalProfileRepositoryPort physicalProfiles;
	private final ObjectiveRepositoryPort objectives;

	public PrivacyService(
			PrivacyRepositoryPort privacy,
			UserRepositoryPort users,
			PhysicalProfileRepositoryPort physicalProfiles,
			ObjectiveRepositoryPort objectives
	) {
		this.privacy = privacy;
		this.users = users;
		this.physicalProfiles = physicalProfiles;
		this.objectives = objectives;
	}

	@Override
	@Transactional(readOnly = true)
	public List<Privacy.Consent> listConsents(String userId) {
		Integer id = requireUser(userId);
		return privacy.findConsentsByUserId(id);
	}

	@Override
	@Transactional
	public UpsertConsentResult upsertConsent(String userId, ConsentCommand command) {
		Integer id = requireUser(userId);
		validateConsent(command);
		var existing = privacy.findConsent(id, command.scope(), command.version());
		Privacy.Consent consent = existing.map(current -> new Privacy.Consent(
				current.id(),
				id,
				command.scope(),
				command.version(),
				command.accepted(),
				command.effectiveDate(),
				current.recordedAt(),
				command.accepted() ? null : command.effectiveDate()
		)).orElseGet(() -> new Privacy.Consent(
				null,
				id,
				command.scope(),
				command.version(),
				command.accepted(),
				command.effectiveDate(),
				command.effectiveDate().atStartOfDay(ZoneOffset.UTC).toInstant(),
				command.accepted() ? null : command.effectiveDate()
		));
		Privacy.Consent saved = privacy.saveConsent(consent);
		return new UpsertConsentResult(saved, existing.isEmpty());
	}

	@Override
	@Transactional
	public Privacy.Consent revokeConsent(String userId, String consentId, LocalDate effectiveDate) {
		Integer id = requireUser(userId);
		Integer consentIdentifier;
		try {
			consentIdentifier = Integer.valueOf(consentId);
		} catch (NumberFormatException exception) {
			throw new BadRequestException("consentId inválido");
		}
		Privacy.Consent consent = privacy.findConsentById(consentIdentifier)
				.orElseThrow(() -> new NotFoundException("Consentimiento no encontrado"));
		if (!consent.userId().equals(id)) {
			throw new ForbiddenException("Consentimiento no pertenece al usuario");
		}
		return privacy.saveConsent(new Privacy.Consent(
				consent.id(),
				consent.userId(),
				consent.scope(),
				consent.version(),
				false,
				consent.effectiveDate(),
				consent.recordedAt(),
				effectiveDate
		));
	}

	@Override
	@Transactional(readOnly = true)
	public Privacy.TrainerConsent getTrainerConsent(String trainerId) {
		Integer id = parseInteger(trainerId, "trainerId");
		if (!privacy.trainerExists(id)) {
			throw new NotFoundException("Entrenador no encontrado");
		}
		return privacy.findTrainerConsent(id).orElseThrow(() -> new NotFoundException("Consentimiento de entrenador no encontrado"));
	}

	@Override
	@Transactional
	public Privacy.TrainerConsent saveTrainerConsent(String trainerId, TrainerConsentCommand command) {
		Integer id = parseInteger(trainerId, "trainerId");
		if (!privacy.trainerExists(id)) {
			throw new NotFoundException("Entrenador no encontrado");
		}
		if (command.certificateUrl() != null && !command.certificateUrl().startsWith("https://")) {
			throw new BadRequestException("url_certificado debe usar HTTPS");
		}
		var existing = privacy.findTrainerConsent(id);
		String reviewStatus = existing.map(Privacy.TrainerConsent::reviewStatus).orElse("PENDIENTE");
		if (!REVIEW_STATUSES.contains(reviewStatus)) {
			throw new BadRequestException("estado_revision inválido");
		}
		Privacy.TrainerConsent consent = new Privacy.TrainerConsent(
				id,
				command.acceptsDataTreatment(),
				command.consentDate().atStartOfDay(ZoneOffset.UTC).toInstant(),
				command.certificateUrl(),
				reviewStatus,
				existing.map(Privacy.TrainerConsent::reviewedBy).orElse(null),
				existing.map(Privacy.TrainerConsent::reviewDate).orElse(null),
				existing.map(Privacy.TrainerConsent::reviewReason).orElse(null)
		);
		return privacy.saveTrainerConsent(consent);
	}

	@Override
	@Transactional
	public Privacy.TrainerConsent reviewTrainerConsent(String trainerId, String reviewerId, String status, String reason) {
		Integer id = parseInteger(trainerId, "trainerId");
		Integer reviewer = parseInteger(reviewerId, "X-Internal-User-Id");
		if (!privacy.trainerExists(id)) {
			throw new NotFoundException("Entrenador no encontrado");
		}
		Privacy.TrainerConsent existing = privacy.findTrainerConsent(id)
				.orElseThrow(() -> new NotFoundException("Consentimiento de entrenador no encontrado"));
		if (!REVIEW_STATUSES.contains(status) || "PENDIENTE".equals(status)) {
			throw new BadRequestException("Estado de revisión inválido");
		}
		if (!"PENDIENTE".equals(existing.reviewStatus())) {
			throw new BadRequestException("Transición de revisión inválida");
		}
		return privacy.saveTrainerConsent(new Privacy.TrainerConsent(
				existing.trainerId(),
				existing.acceptsDataTreatment(),
				existing.consentDate(),
				existing.certificateUrl(),
				status,
				reviewer,
				Instant.now(),
				reason
		));
	}

	@Override
	@Transactional(readOnly = true)
	public Privacy.UserDataExport exportUserData(String userId) {
		Integer id = requireUser(userId);
		User user = users.findById(id).orElseThrow(() -> new NotFoundException("Usuario no encontrado"));
		PhysicalProfile physical = physicalProfiles.findByUserId(id).orElse(null);
		Map<String, Object> profile = new LinkedHashMap<>();
		profile.put("id", String.valueOf(user.id()));
		profile.put("name", user.name());
		profile.put("email", user.email());
		profile.put("role", user.role());
		profile.put("birthDate", user.birthDate());
		profile.put("gender", user.gender());
		profile.put("registrationDate", user.registrationDate());
		if (physical != null) {
			profile.put("physicalProfile", Map.of(
					"heightCm", physical.heightCm(),
					"weightKg", physical.weightKg(),
					"activityLevel", physical.activityLevel(),
					"medicalConditions", physical.medicalConditions()
			));
		}
		List<Object> objectiveExport = objectives.findByUserId(id).stream().map(objective -> {
			Map<String, Object> item = new LinkedHashMap<>();
			item.put("id", String.valueOf(objective.id()));
			item.put("type", objective.type());
			item.put("targetValue", objective.targetValue());
			item.put("deadline", objective.deadline());
			item.put("status", objective.status());
			return (Object) item;
		}).toList();
		return new Privacy.UserDataExport(id, Instant.now(), profile, List.of(), objectiveExport, List.of());
	}

	@Override
	@Transactional
	public Privacy.DeletionRequest createDeletionRequest(String userId, String reason, Instant requestedAt) {
		Integer id = requireUser(userId);
		if (privacy.hasActiveDeletionRequest(id)) {
			throw new ConflictException("Ya existe una solicitud de eliminación activa");
		}
		return privacy.saveDeletionRequest(new Privacy.DeletionRequest(
				null,
				id,
				"PENDIENTE",
				requestedAt == null ? Instant.now() : requestedAt,
				reason,
				null,
				null
		));
	}

	@Override
	@Transactional(readOnly = true)
	public List<Privacy.DeletionRequest> listDeletionRequests(String userId) {
		Integer id = requireUser(userId);
		return privacy.findDeletionRequestsByUserId(id);
	}

	private Integer requireUser(String userId) {
		Integer id = parseInteger(userId, "userId");
		users.findById(id).orElseThrow(() -> new NotFoundException("Usuario no encontrado"));
		return id;
	}

	private void validateConsent(ConsentCommand command) {
		if (command.scope() == null || !CONSENT_SCOPES.contains(command.scope())) {
			throw new BadRequestException("scope inválido");
		}
		if (command.version() == null || command.version().isBlank()) {
			throw new BadRequestException("version requerida");
		}
		if (command.effectiveDate() == null) {
			throw new BadRequestException("effectiveDate requerida");
		}
	}

	private Integer parseInteger(String value, String field) {
		try {
			return Integer.valueOf(value);
		} catch (NumberFormatException | NullPointerException exception) {
			throw new BadRequestException(field + " inválido");
		}
	}
}

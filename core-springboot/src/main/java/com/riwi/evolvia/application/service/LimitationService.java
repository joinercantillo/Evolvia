package com.riwi.evolvia.application.service;

import com.riwi.evolvia.application.ports.input.LimitationUseCases;
import com.riwi.evolvia.application.ports.output.ContraindicationRepositoryPort;
import com.riwi.evolvia.application.ports.output.ExerciseRepositoryPort;
import com.riwi.evolvia.application.ports.output.LimitationAuditPort;
import com.riwi.evolvia.application.ports.output.LimitationRepositoryPort;
import com.riwi.evolvia.application.ports.output.RecommendationInvalidationPort;
import com.riwi.evolvia.application.ports.output.UserRepositoryPort;
import com.riwi.evolvia.application.service.DomainExceptions.BadRequestException;
import com.riwi.evolvia.application.service.DomainExceptions.ConflictException;
import com.riwi.evolvia.application.service.DomainExceptions.ForbiddenException;
import com.riwi.evolvia.application.service.DomainExceptions.NotFoundException;
import com.riwi.evolvia.domain.Contraindication;
import com.riwi.evolvia.domain.Exercise;
import com.riwi.evolvia.domain.Limitation;
import com.riwi.evolvia.domain.LimitationSeverity;
import com.riwi.evolvia.domain.LimitationStatus;
import com.riwi.evolvia.domain.SafetyEvaluationResult;
import com.riwi.evolvia.domain.SafetyRulesEngine;
import com.riwi.evolvia.domain.UserRole;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LimitationService implements LimitationUseCases {
	private final LimitationRepositoryPort limitationRepository;
	private final ExerciseRepositoryPort exerciseRepository;
	private final ContraindicationRepositoryPort contraindicationRepository;
	private final RecommendationInvalidationPort recommendationInvalidation;
	private final LimitationAuditPort auditPort;
	private final UserRepositoryPort userRepository;
	private final SafetyRulesEngine safetyRulesEngine;

	public LimitationService(
			LimitationRepositoryPort limitationRepository,
			ExerciseRepositoryPort exerciseRepository,
			ContraindicationRepositoryPort contraindicationRepository,
			RecommendationInvalidationPort recommendationInvalidation,
			LimitationAuditPort auditPort,
			UserRepositoryPort userRepository,
			SafetyRulesEngine safetyRulesEngine
	) {
		this.limitationRepository = limitationRepository;
		this.exerciseRepository = exerciseRepository;
		this.contraindicationRepository = contraindicationRepository;
		this.recommendationInvalidation = recommendationInvalidation;
		this.auditPort = auditPort;
		this.userRepository = userRepository;
		this.safetyRulesEngine = safetyRulesEngine;
	}

	@Override
	@Transactional
	public LimitationMutationResult createLimitation(
			ActorContext actor,
			Integer targetUserId,
			CreateLimitationCommand command
	) {
		validateActor(actor);
		authorizeWrite(actor, targetUserId, "CREATE_LIMITATION");
		ensureUserExists(targetUserId);

		if (command == null) {
			throw new BadRequestException("Datos de limitación requeridos");
		}
		String bodyZone = validateBodyZone(command.bodyZone());
		String description = validateDescription(command.description());
		LimitationSeverity severity = parseRequiredSeverity(command.severity());
		LocalDate reportDate = validateReportDate(command.reportDate(), LocalDate.now());

		Limitation saved = limitationRepository.save(new Limitation(
				null,
				targetUserId,
				bodyZone,
				description,
				severity.name(),
				LimitationStatus.ACTIVA,
				reportDate,
				LocalDateTime.now()
		));

		int invalidated = reevaluateAndInvalidateRecommendations(targetUserId);
		auditPort.record(
				actor.userId(),
				actor.role(),
				targetUserId,
				saved.id(),
				"CREATE_LIMITATION",
				"severity=" + saved.severity() + ";invalidatedRecommendations=" + invalidated
		);

		return new LimitationMutationResult(saved, invalidated, SafetyRulesEngine.SELF_DECLARED_DISCLAIMER);
	}

	@Override
	@Transactional
	public LimitationListResult listLimitations(ActorContext actor, Integer targetUserId, String statusFilter) {
		validateActor(actor);
		authorizeRead(actor, targetUserId, "LIST_LIMITATIONS");
		ensureUserExists(targetUserId);

		List<Limitation> items;
		if (statusFilter == null || statusFilter.isBlank() || "ALL".equalsIgnoreCase(statusFilter.trim())) {
			items = limitationRepository.findByUserId(targetUserId);
		} else {
			LimitationStatus status = LimitationStatus.tryParse(statusFilter)
					.orElseThrow(() -> new BadRequestException("Estado inválido; use ACTIVA, RESUELTA o ALL"));
			items = limitationRepository.findByUserIdAndStatus(targetUserId, status);
		}

		auditPort.record(
				actor.userId(),
				actor.role(),
				targetUserId,
				null,
				"LIST_LIMITATIONS",
				"count=" + items.size()
		);

		return new LimitationListResult(targetUserId, SafetyRulesEngine.SELF_DECLARED_DISCLAIMER, items);
	}

	@Override
	@Transactional
	public LimitationMutationResult updateLimitation(
			ActorContext actor,
			Integer targetUserId,
			Integer limitationId,
			UpdateLimitationCommand command
	) {
		validateActor(actor);
		authorizeWrite(actor, targetUserId, "UPDATE_LIMITATION");
		ensureUserExists(targetUserId);

		if (command == null || (command.bodyZone() == null && command.description() == null
				&& command.severity() == null && command.status() == null && command.reportDate() == null)) {
			throw new BadRequestException("Debe enviar al menos un campo para actualizar");
		}

		Limitation existing = limitationRepository.findById(limitationId)
				.filter(l -> l.userId().equals(targetUserId))
				.orElseThrow(() -> new NotFoundException("Limitación no encontrada"));

		String bodyZone = command.bodyZone() == null ? existing.bodyZone() : validateBodyZone(command.bodyZone());
		String description = command.description() == null
				? existing.description()
				: validateDescription(command.description());
		String severity = command.severity() == null
				? existing.severity()
				: parseRequiredSeverity(command.severity()).name();
		LimitationStatus status = command.status() == null
				? existing.status()
				: LimitationStatus.tryParse(command.status())
						.orElseThrow(() -> new BadRequestException("Estado inválido; use ACTIVA o RESUELTA"));
		LocalDate reportDate = command.reportDate() == null
				? existing.reportDate()
				: validateReportDate(command.reportDate(), existing.reportDate());

		Limitation updated = limitationRepository.save(new Limitation(
				existing.id(),
				existing.userId(),
				bodyZone,
				description,
				severity,
				status,
				reportDate,
				LocalDateTime.now()
		));

		int invalidated = reevaluateAndInvalidateRecommendations(targetUserId);
		auditPort.record(
				actor.userId(),
				actor.role(),
				targetUserId,
				updated.id(),
				"UPDATE_LIMITATION",
				"status=" + updated.status() + ";severity=" + updated.severity()
						+ ";invalidatedRecommendations=" + invalidated
		);

		return new LimitationMutationResult(updated, invalidated, SafetyRulesEngine.SELF_DECLARED_DISCLAIMER);
	}

	@Override
	@Transactional
	public SafeExercisesResult evaluateSafeExercises(ActorContext actor, Integer targetUserId) {
		validateActor(actor);
		authorizeRead(actor, targetUserId, "EVALUATE_SAFE_EXERCISES");
		ensureUserExists(targetUserId);

		SafetyEvaluationResult evaluation = runSafetyEvaluation(targetUserId);

		auditPort.record(
				actor.userId(),
				actor.role(),
				targetUserId,
				null,
				"EVALUATE_SAFE_EXERCISES",
				"rulesVersion=" + evaluation.rulesVersion()
						+ ";allowed=" + evaluation.allowedExercises().size()
						+ ";blocked=" + evaluation.blockedExercises().size()
		);

		return new SafeExercisesResult(targetUserId, SafetyRulesEngine.SELF_DECLARED_DISCLAIMER, evaluation);
	}

	@Override
	@Transactional
	public Contraindication createContraindication(ActorContext actor, CreateContraindicationCommand command) {
		validateActor(actor);
		if (actor.role() != UserRole.ENTRENADOR && actor.role() != UserRole.ADMIN) {
			auditPort.record(actor.userId(), actor.role(), null, null, "DENIED_CREATE_CONTRAINDICATION", "role_not_allowed");
			throw new ForbiddenException("Solo entrenadores o administradores pueden registrar contraindicaciones");
		}
		if (command == null || command.exerciseId() == null || command.limitationId() == null) {
			throw new BadRequestException("exerciseId y limitationId son obligatorios");
		}
		String reason = command.reason() == null ? "" : command.reason().trim();
		if (reason.length() < 3 || reason.length() > 1000) {
			throw new BadRequestException("El motivo debe tener entre 3 y 1000 caracteres");
		}

		exerciseRepository.findById(command.exerciseId())
				.orElseThrow(() -> new NotFoundException("Ejercicio no encontrado"));
		Limitation limitation = limitationRepository.findById(command.limitationId())
				.orElseThrow(() -> new NotFoundException("Limitación no encontrada"));

		if (contraindicationRepository.existsByExerciseIdAndLimitationId(command.exerciseId(), command.limitationId())) {
			throw new ConflictException("La contraindicación ya existe para este ejercicio y limitación");
		}

		Contraindication saved = contraindicationRepository.save(new Contraindication(
				null,
				command.exerciseId(),
				command.limitationId(),
				reason
		));

		int invalidated = limitation.isActive()
				? reevaluateAndInvalidateRecommendations(limitation.userId())
				: 0;

		auditPort.record(
				actor.userId(),
				actor.role(),
				limitation.userId(),
				limitation.id(),
				"CREATE_CONTRAINDICATION",
				"exerciseId=" + saved.exerciseId() + ";invalidatedRecommendations=" + invalidated
		);

		return saved;
	}

	@Override
	@Transactional
	public List<Contraindication> listContraindications(ActorContext actor, Integer limitationId, Integer exerciseId) {
		validateActor(actor);
		if (actor.role() != UserRole.ENTRENADOR && actor.role() != UserRole.ADMIN) {
			auditPort.record(actor.userId(), actor.role(), null, limitationId, "DENIED_LIST_CONTRAINDICATIONS", "role_not_allowed");
			throw new ForbiddenException("Solo entrenadores o administradores pueden consultar contraindicaciones");
		}
		List<Contraindication> items = contraindicationRepository.findAllFiltered(limitationId, exerciseId);
		auditPort.record(
				actor.userId(),
				actor.role(),
				null,
				limitationId,
				"LIST_CONTRAINDICATIONS",
				"count=" + items.size()
		);
		return items;
	}

	private int reevaluateAndInvalidateRecommendations(Integer userId) {
		SafetyEvaluationResult evaluation = runSafetyEvaluation(userId);
		return recommendationInvalidation.invalidateUnsafeRecommendations(userId, evaluation.allowedExerciseIds());
	}

	private SafetyEvaluationResult runSafetyEvaluation(Integer userId) {
		List<Exercise> exercises = exerciseRepository.findAll();
		List<Limitation> userLimitations = limitationRepository.findByUserId(userId);
		List<Integer> activeLimitationIds = userLimitations.stream()
				.filter(Limitation::isActive)
				.map(Limitation::id)
				.toList();
		List<Contraindication> contraindications = contraindicationRepository.findByLimitationIds(activeLimitationIds);
		return safetyRulesEngine.evaluate(exercises, userLimitations, contraindications, Instant.now());
	}

	private void validateActor(ActorContext actor) {
		if (actor == null || actor.userId() == null || actor.userId() <= 0 || actor.role() == null) {
			throw new BadRequestException("Contexto de actor inválido");
		}
	}

	private void authorizeWrite(ActorContext actor, Integer targetUserId, String action) {
		if (targetUserId == null || targetUserId <= 0) {
			throw new BadRequestException("Usuario objetivo inválido");
		}
		boolean allowed = actor.role() == UserRole.ADMIN
				|| (actor.role() == UserRole.ATLETA && actor.userId().equals(targetUserId));
		if (!allowed) {
			auditPort.record(actor.userId(), actor.role(), targetUserId, null, "DENIED_" + action, "ownership_or_role");
			throw new ForbiddenException("No tiene permisos para modificar limitaciones de este usuario");
		}
	}

	private void authorizeRead(ActorContext actor, Integer targetUserId, String action) {
		if (targetUserId == null || targetUserId <= 0) {
			throw new BadRequestException("Usuario objetivo inválido");
		}
		boolean allowed = actor.role() == UserRole.ADMIN
				|| actor.role() == UserRole.ENTRENADOR
				|| (actor.role() == UserRole.ATLETA && actor.userId().equals(targetUserId));
		if (!allowed) {
			auditPort.record(actor.userId(), actor.role(), targetUserId, null, "DENIED_" + action, "ownership_or_role");
			throw new ForbiddenException("No tiene permisos para consultar información de este usuario");
		}
	}

	private void ensureUserExists(Integer userId) {
		userRepository.findById(userId)
				.orElseThrow(() -> new NotFoundException("Usuario no encontrado"));
	}

	private String validateBodyZone(String raw) {
		if (raw == null || raw.isBlank()) {
			throw new BadRequestException("La zona corporal es obligatoria");
		}
		String trimmed = raw.trim();
		if (trimmed.length() < 2 || trimmed.length() > 100) {
			throw new BadRequestException("La zona corporal debe tener entre 2 y 100 caracteres");
		}
		return trimmed;
	}

	private String validateDescription(String raw) {
		if (raw == null) {
			return null;
		}
		String trimmed = raw.trim();
		if (trimmed.length() > 1000) {
			throw new BadRequestException("La descripción no puede superar 1000 caracteres");
		}
		return trimmed.isEmpty() ? null : trimmed;
	}

	private LimitationSeverity parseRequiredSeverity(String raw) {
		return LimitationSeverity.tryParse(raw)
				.orElseThrow(() -> new BadRequestException(
						"Severidad inválida; use LEVE, MODERADA o SEVERA (recibido: "
								+ (raw == null ? "null" : raw.trim().toUpperCase(Locale.ROOT)) + ")"
				));
	}

	private LocalDate validateReportDate(LocalDate reportDate, LocalDate fallback) {
		LocalDate effective = reportDate == null ? fallback : reportDate;
		if (effective.isAfter(LocalDate.now())) {
			throw new BadRequestException("La fecha de reporte no puede ser futura");
		}
		return effective;
	}
}

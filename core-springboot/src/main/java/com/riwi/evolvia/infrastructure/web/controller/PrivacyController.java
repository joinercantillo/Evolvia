package com.riwi.evolvia.infrastructure.web.controller;

import com.riwi.evolvia.application.ports.input.PrivacyUseCases;
import com.riwi.evolvia.application.ports.input.PrivacyUseCases.ConsentCommand;
import com.riwi.evolvia.application.ports.input.PrivacyUseCases.TrainerConsentCommand;
import com.riwi.evolvia.application.service.AuthExceptions.BadRequestException;
import com.riwi.evolvia.application.service.ProfileExceptions.ForbiddenException;
import com.riwi.evolvia.domain.Privacy;
import com.riwi.evolvia.infrastructure.web.dto.PrivacyDtos.ConsentResponse;
import com.riwi.evolvia.infrastructure.web.dto.PrivacyDtos.DeletionRequestCreateRequest;
import com.riwi.evolvia.infrastructure.web.dto.PrivacyDtos.DeletionRequestResponse;
import com.riwi.evolvia.infrastructure.web.dto.PrivacyDtos.RevokeConsentRequest;
import com.riwi.evolvia.infrastructure.web.dto.PrivacyDtos.Revision;
import com.riwi.evolvia.infrastructure.web.dto.PrivacyDtos.TrainerConsentRequest;
import com.riwi.evolvia.infrastructure.web.dto.PrivacyDtos.TrainerConsentResponse;
import com.riwi.evolvia.infrastructure.web.dto.PrivacyDtos.TrainerConsentReviewRequest;
import com.riwi.evolvia.infrastructure.web.dto.PrivacyDtos.UpsertConsentRequest;
import com.riwi.evolvia.infrastructure.web.dto.PrivacyDtos.UserDataExportResponse;
import jakarta.validation.Valid;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/internal/v1")
public class PrivacyController {
	private final PrivacyUseCases privacyUseCases;

	public PrivacyController(PrivacyUseCases privacyUseCases) {
		this.privacyUseCases = privacyUseCases;
	}

	@GetMapping("/users/{userId}/consents")
	public List<ConsentResponse> listConsents(@PathVariable String userId) {
		return privacyUseCases.listConsents(userId).stream().map(this::toConsentResponse).toList();
	}

	@PostMapping("/users/{userId}/consents")
	public ResponseEntity<ConsentResponse> upsertConsent(
			@PathVariable String userId,
			@Valid @RequestBody UpsertConsentRequest request
	) {
		boolean accepted;
		if ("ACEPTADO".equals(request.status())) {
			accepted = true;
		} else if ("REVOCADO".equals(request.status())) {
			accepted = false;
		} else {
			throw new BadRequestException("status inválido");
		}
		var result = privacyUseCases.upsertConsent(userId, new ConsentCommand(
				request.scope(),
				request.version(),
				accepted,
				request.effectiveDate(),
				request.source()
		));
		return ResponseEntity.status(result.created() ? HttpStatus.CREATED : HttpStatus.OK).body(toConsentResponse(result.consent()));
	}

	@PostMapping("/users/{userId}/consents/{consentId}/revoke")
	public ConsentResponse revokeConsent(
			@PathVariable String userId,
			@PathVariable String consentId,
			@RequestBody(required = false) RevokeConsentRequest request
	) {
		LocalDate effectiveDate = request == null || request.effectiveDate() == null
				? LocalDate.now()
				: request.effectiveDate();
		return toConsentResponse(privacyUseCases.revokeConsent(userId, consentId, effectiveDate));
	}

	@GetMapping("/trainers/{trainerId}/consent")
	public TrainerConsentResponse getTrainerConsent(@PathVariable String trainerId) {
		return toTrainerConsentResponse(privacyUseCases.getTrainerConsent(trainerId));
	}

	@PutMapping("/trainers/{trainerId}/consent")
	public TrainerConsentResponse saveTrainerConsent(
			@PathVariable String trainerId,
			@Valid @RequestBody TrainerConsentRequest request
	) {
		if (!trainerId.equals(request.entrenadorId())) {
			throw new BadRequestException("entrenador_id no coincide con la ruta");
		}
		return toTrainerConsentResponse(privacyUseCases.saveTrainerConsent(trainerId, new TrainerConsentCommand(
				request.aceptaTratamientoDatos(),
				request.fechaConsentimiento(),
				request.urlCertificado()
		)));
	}

	@PatchMapping("/trainers/{trainerId}/consent/review")
	public TrainerConsentResponse reviewTrainerConsent(
			@PathVariable String trainerId,
			@Valid @RequestBody TrainerConsentReviewRequest request,
			@RequestHeader(name = "X-Internal-User-Role", required = false) String role,
			@RequestHeader(name = "X-Internal-User-Id", required = false) String reviewerId
	) {
		if (!"ADMIN".equals(role)) {
			throw new ForbiddenException("Se requiere rol ADMIN");
		}
		if (reviewerId == null || reviewerId.isBlank()) {
			throw new ForbiddenException("Falta X-Internal-User-Id");
		}
		return toTrainerConsentResponse(privacyUseCases.reviewTrainerConsent(
				trainerId,
				reviewerId,
				request.estadoRevision(),
				request.motivo()
		));
	}

	@GetMapping("/users/{userId}/export")
	public UserDataExportResponse exportUserData(@PathVariable String userId) {
		Privacy.UserDataExport export = privacyUseCases.exportUserData(userId);
		return new UserDataExportResponse(
				String.valueOf(export.userId()),
				export.generatedAt(),
				export.profile(),
				export.measurements(),
				export.objectives(),
				export.sessions()
		);
	}

	@PostMapping("/users/{userId}/deletion-requests")
	public ResponseEntity<DeletionRequestResponse> createDeletionRequest(
			@PathVariable String userId,
			@RequestBody(required = false) DeletionRequestCreateRequest request
	) {
		var created = privacyUseCases.createDeletionRequest(
				userId,
				request == null ? null : request.reason(),
				request == null ? null : request.requestedAt()
		);
		return ResponseEntity.status(HttpStatus.CREATED).body(toDeletionRequestResponse(created));
	}

	@GetMapping("/users/{userId}/deletion-requests")
	public List<DeletionRequestResponse> listDeletionRequests(@PathVariable String userId) {
		return privacyUseCases.listDeletionRequests(userId).stream().map(this::toDeletionRequestResponse).toList();
	}

	private ConsentResponse toConsentResponse(Privacy.Consent consent) {
		return new ConsentResponse(
				String.valueOf(consent.id()),
				String.valueOf(consent.userId()),
				consent.version(),
				consent.scope(),
				consent.accepted() ? "ACEPTADO" : "REVOCADO",
				consent.effectiveDate(),
				consent.recordedAt(),
				null
		);
	}

	private TrainerConsentResponse toTrainerConsentResponse(Privacy.TrainerConsent consent) {
		Revision revision = consent.reviewedBy() == null && consent.reviewDate() == null
				? null
				: new Revision(
						consent.reviewedBy() == null ? null : String.valueOf(consent.reviewedBy()),
						consent.reviewDate(),
						consent.reviewReason()
				);
		return new TrainerConsentResponse(
				String.valueOf(consent.trainerId()),
				consent.acceptsDataTreatment(),
				LocalDate.ofInstant(consent.consentDate(), ZoneOffset.UTC),
				consent.certificateUrl(),
				consent.reviewStatus(),
				revision
		);
	}

	private DeletionRequestResponse toDeletionRequestResponse(Privacy.DeletionRequest request) {
		return new DeletionRequestResponse(
				String.valueOf(request.id()),
				String.valueOf(request.userId()),
				request.status(),
				request.requestedAt(),
				request.reason(),
				request.resolvedAt(),
				request.result(),
				null
		);
	}
}

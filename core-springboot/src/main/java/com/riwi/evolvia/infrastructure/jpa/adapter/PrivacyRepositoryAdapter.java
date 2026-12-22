package com.riwi.evolvia.infrastructure.jpa.adapter;

import com.riwi.evolvia.application.ports.output.PrivacyRepositoryPort;
import com.riwi.evolvia.domain.Privacy;
import com.riwi.evolvia.infrastructure.jpa.entity.ConsentimientoEntrenadorEntity;
import com.riwi.evolvia.infrastructure.jpa.entity.ConsentimientoUsuarioEntity;
import com.riwi.evolvia.infrastructure.jpa.entity.SolicitudEliminacionEntity;
import com.riwi.evolvia.infrastructure.jpa.repository.ConsentimientoEntrenadorJpaRepository;
import com.riwi.evolvia.infrastructure.jpa.repository.ConsentimientoUsuarioJpaRepository;
import com.riwi.evolvia.infrastructure.jpa.repository.SolicitudEliminacionJpaRepository;
import com.riwi.evolvia.infrastructure.jpa.repository.TrainerJpaRepository;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Component;

@Component
public class PrivacyRepositoryAdapter implements PrivacyRepositoryPort {
	private final ConsentimientoUsuarioJpaRepository consents;
	private final ConsentimientoEntrenadorJpaRepository trainerConsents;
	private final SolicitudEliminacionJpaRepository deletionRequests;
	private final TrainerJpaRepository trainers;

	public PrivacyRepositoryAdapter(
			ConsentimientoUsuarioJpaRepository consents,
			ConsentimientoEntrenadorJpaRepository trainerConsents,
			SolicitudEliminacionJpaRepository deletionRequests,
			TrainerJpaRepository trainers
	) {
		this.consents = consents;
		this.trainerConsents = trainerConsents;
		this.deletionRequests = deletionRequests;
		this.trainers = trainers;
	}

	@Override
	public List<Privacy.Consent> findConsentsByUserId(Integer userId) {
		return consents.findByUserId(userId).stream().map(this::toConsent).toList();
	}

	@Override
	public Optional<Privacy.Consent> findConsent(Integer userId, String scope, String version) {
		return consents.findByUserIdAndScopeAndVersion(userId, scope, version).map(this::toConsent);
	}

	@Override
	public Optional<Privacy.Consent> findConsentById(Integer id) {
		return consents.findById(id).map(this::toConsent);
	}

	@Override
	public Privacy.Consent saveConsent(Privacy.Consent consent) {
		ConsentimientoUsuarioEntity entity = consent.id() == null
				? new ConsentimientoUsuarioEntity()
				: consents.findById(consent.id()).orElse(new ConsentimientoUsuarioEntity());
		entity.setId(consent.id());
		entity.setUserId(consent.userId());
		entity.setScope(consent.scope());
		entity.setVersion(consent.version());
		entity.setAccepted(consent.accepted());
		entity.setConsentDate(consent.effectiveDate());
		entity.setRevokedDate(consent.revokedAt());
		return toConsent(consents.save(entity));
	}

	@Override
	public Optional<Privacy.TrainerConsent> findTrainerConsent(Integer trainerId) {
		return trainerConsents.findByTrainerId(trainerId).map(this::toTrainerConsent);
	}

	@Override
	public boolean trainerExists(Integer trainerId) {
		return trainers.existsById(trainerId);
	}

	@Override
	public Privacy.TrainerConsent saveTrainerConsent(Privacy.TrainerConsent consent) {
		ConsentimientoEntrenadorEntity entity = trainerConsents.findByTrainerId(consent.trainerId())
				.orElseGet(ConsentimientoEntrenadorEntity::new);
		entity.setTrainerId(consent.trainerId());
		entity.setAcceptsDataTreatment(consent.acceptsDataTreatment());
		entity.setConsentDate(LocalDateTime.ofInstant(consent.consentDate(), ZoneOffset.UTC));
		entity.setCertificateUrl(consent.certificateUrl());
		entity.setReviewStatus(consent.reviewStatus());
		entity.setReviewedBy(consent.reviewedBy());
		entity.setReviewDate(consent.reviewDate() == null ? null : LocalDateTime.ofInstant(consent.reviewDate(), ZoneOffset.UTC));
		entity.setReviewReason(consent.reviewReason());
		return toTrainerConsent(trainerConsents.save(entity));
	}

	@Override
	public Privacy.DeletionRequest saveDeletionRequest(Privacy.DeletionRequest request) {
		SolicitudEliminacionEntity entity = request.id() == null
				? new SolicitudEliminacionEntity()
				: deletionRequests.findById(request.id()).orElse(new SolicitudEliminacionEntity());
		entity.setId(request.id());
		entity.setUserId(request.userId());
		entity.setStatus(request.status());
		entity.setReason(request.reason());
		entity.setRequestedAt(LocalDateTime.ofInstant(request.requestedAt(), ZoneOffset.UTC));
		entity.setResolvedAt(request.resolvedAt() == null ? null : LocalDateTime.ofInstant(request.resolvedAt(), ZoneOffset.UTC));
		entity.setResult(request.result());
		return toDeletionRequest(deletionRequests.save(entity));
	}

	@Override
	public List<Privacy.DeletionRequest> findDeletionRequestsByUserId(Integer userId) {
		return deletionRequests.findByUserId(userId).stream().map(this::toDeletionRequest).toList();
	}

	@Override
	public boolean hasActiveDeletionRequest(Integer userId) {
		return deletionRequests.existsByUserIdAndStatusIn(userId, List.of("PENDIENTE", "EN_PROCESO"));
	}

	private Privacy.Consent toConsent(ConsentimientoUsuarioEntity entity) {
		Instant recordedAt = entity.getConsentDate().atStartOfDay(ZoneOffset.UTC).toInstant();
		return new Privacy.Consent(
				entity.getId(),
				entity.getUserId(),
				entity.getScope(),
				entity.getVersion(),
				entity.isAccepted(),
				entity.getConsentDate(),
				recordedAt,
				entity.getRevokedDate()
		);
	}

	private Privacy.TrainerConsent toTrainerConsent(ConsentimientoEntrenadorEntity entity) {
		return new Privacy.TrainerConsent(
				entity.getTrainerId(),
				entity.isAcceptsDataTreatment(),
				entity.getConsentDate().toInstant(ZoneOffset.UTC),
				entity.getCertificateUrl(),
				entity.getReviewStatus(),
				entity.getReviewedBy(),
				entity.getReviewDate() == null ? null : entity.getReviewDate().toInstant(ZoneOffset.UTC),
				entity.getReviewReason()
		);
	}

	private Privacy.DeletionRequest toDeletionRequest(SolicitudEliminacionEntity entity) {
		return new Privacy.DeletionRequest(
				entity.getId(),
				entity.getUserId(),
				entity.getStatus(),
				entity.getRequestedAt().toInstant(ZoneOffset.UTC),
				entity.getReason(),
				entity.getResolvedAt() == null ? null : entity.getResolvedAt().toInstant(ZoneOffset.UTC),
				entity.getResult()
		);
	}
}

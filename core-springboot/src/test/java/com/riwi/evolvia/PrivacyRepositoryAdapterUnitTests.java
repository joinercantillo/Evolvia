package com.riwi.evolvia;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.riwi.evolvia.domain.Privacy;
import com.riwi.evolvia.infrastructure.jpa.adapter.PrivacyRepositoryAdapter;
import com.riwi.evolvia.infrastructure.jpa.entity.ConsentimientoEntrenadorEntity;
import com.riwi.evolvia.infrastructure.jpa.entity.ConsentimientoUsuarioEntity;
import com.riwi.evolvia.infrastructure.jpa.entity.SolicitudEliminacionEntity;
import com.riwi.evolvia.infrastructure.jpa.repository.ConsentimientoEntrenadorJpaRepository;
import com.riwi.evolvia.infrastructure.jpa.repository.ConsentimientoUsuarioJpaRepository;
import com.riwi.evolvia.infrastructure.jpa.repository.SolicitudEliminacionJpaRepository;
import com.riwi.evolvia.infrastructure.jpa.repository.TrainerJpaRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class PrivacyRepositoryAdapterUnitTests {
	private ConsentimientoUsuarioJpaRepository consents;
	private ConsentimientoEntrenadorJpaRepository trainerConsents;
	private SolicitudEliminacionJpaRepository deletionRequests;
	private TrainerJpaRepository trainers;
	private PrivacyRepositoryAdapter adapter;

	@BeforeEach
	void setUp() {
		consents = mock(ConsentimientoUsuarioJpaRepository.class);
		trainerConsents = mock(ConsentimientoEntrenadorJpaRepository.class);
		deletionRequests = mock(SolicitudEliminacionJpaRepository.class);
		trainers = mock(TrainerJpaRepository.class);
		adapter = new PrivacyRepositoryAdapter(consents, trainerConsents, deletionRequests, trainers);
	}

	@Test
	void mapsGeneralConsentsAndSavesExistingAndNew() {
		ConsentimientoUsuarioEntity entity = consentEntity();
		when(consents.findByUserId(1)).thenReturn(List.of(entity));
		when(consents.findByUserIdAndScopeAndVersion(1, "AVISO_PRIVACIDAD", "1.0"))
				.thenReturn(Optional.of(entity));
		when(consents.findById(1)).thenReturn(Optional.of(entity));
		when(consents.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

		assertThat(adapter.findConsentsByUserId(1)).hasSize(1);
		assertThat(adapter.findConsent(1, "AVISO_PRIVACIDAD", "1.0")).isPresent();
		assertThat(adapter.findConsentById(1)).isPresent();
		assertThat(adapter.saveConsent(domainConsent(null)).id()).isNull();
		assertThat(adapter.saveConsent(domainConsent(1)).id()).isEqualTo(1);
	}

	@Test
	void mapsTrainerConsentAndDeletionRequests() {
		ConsentimientoEntrenadorEntity trainerEntity = trainerEntity();
		when(trainers.existsById(10)).thenReturn(true);
		when(trainerConsents.findByTrainerId(10)).thenReturn(Optional.of(trainerEntity));
		when(trainerConsents.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

		assertThat(adapter.trainerExists(10)).isTrue();
		assertThat(adapter.findTrainerConsent(10)).isPresent();
		Privacy.TrainerConsent saved = adapter.saveTrainerConsent(new Privacy.TrainerConsent(
				10, true, Instant.parse("2026-12-22T00:00:00Z"), null, "PENDIENTE", null, null, null));
		assertThat(saved.trainerId()).isEqualTo(10);

		SolicitudEliminacionEntity deletionEntity = deletionEntity();
		when(deletionRequests.findByUserId(1)).thenReturn(List.of(deletionEntity));
		when(deletionRequests.findById(1)).thenReturn(Optional.of(deletionEntity));
		when(deletionRequests.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
		when(deletionRequests.existsByUserIdAndStatusIn(1, List.of("PENDIENTE", "EN_PROCESO"))).thenReturn(true);

		assertThat(adapter.findDeletionRequestsByUserId(1)).hasSize(1);
		assertThat(adapter.hasActiveDeletionRequest(1)).isTrue();
		assertThat(adapter.saveDeletionRequest(new Privacy.DeletionRequest(
				null, 1, "PENDIENTE", Instant.parse("2026-12-22T12:00:00Z"), "Motivo", null, null)).userId()).isEqualTo(1);
		assertThat(adapter.saveDeletionRequest(new Privacy.DeletionRequest(
				1, 1, "COMPLETADA", Instant.parse("2026-12-22T12:00:00Z"), "Motivo",
				Instant.parse("2026-12-23T12:00:00Z"), "OK")).status()).isEqualTo("COMPLETADA");
	}

	private Privacy.Consent domainConsent(Integer id) {
		return new Privacy.Consent(id, 1, "AVISO_PRIVACIDAD", "1.0", true,
				LocalDate.of(2026, 12, 22), Instant.parse("2026-12-22T00:00:00Z"), null);
	}

	private ConsentimientoUsuarioEntity consentEntity() {
		ConsentimientoUsuarioEntity entity = new ConsentimientoUsuarioEntity();
		entity.setId(1);
		entity.setUserId(1);
		entity.setScope("AVISO_PRIVACIDAD");
		entity.setVersion("1.0");
		entity.setAccepted(true);
		entity.setConsentDate(LocalDate.of(2026, 12, 22));
		return entity;
	}

	private ConsentimientoEntrenadorEntity trainerEntity() {
		ConsentimientoEntrenadorEntity entity = new ConsentimientoEntrenadorEntity();
		entity.setId(1);
		entity.setTrainerId(10);
		entity.setAcceptsDataTreatment(true);
		entity.setConsentDate(LocalDateTime.ofInstant(Instant.parse("2026-12-22T00:00:00Z"), ZoneOffset.UTC));
		entity.setCertificateUrl("https://example.test/cert.pdf");
		entity.setReviewStatus("APROBADO");
		entity.setReviewedBy(7);
		entity.setReviewDate(LocalDateTime.ofInstant(Instant.parse("2026-12-23T00:00:00Z"), ZoneOffset.UTC));
		entity.setReviewReason("Verificado");
		return entity;
	}

	private SolicitudEliminacionEntity deletionEntity() {
		SolicitudEliminacionEntity entity = new SolicitudEliminacionEntity();
		entity.setId(1);
		entity.setUserId(1);
		entity.setStatus("COMPLETADA");
		entity.setReason("Motivo");
		entity.setRequestedAt(LocalDateTime.ofInstant(Instant.parse("2026-12-22T12:00:00Z"), ZoneOffset.UTC));
		entity.setResolvedAt(LocalDateTime.ofInstant(Instant.parse("2026-12-23T12:00:00Z"), ZoneOffset.UTC));
		entity.setResult("OK");
		return entity;
	}
}

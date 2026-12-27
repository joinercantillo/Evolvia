package com.riwi.evolvia;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.riwi.evolvia.application.ports.input.AnthropometryUseCases;
import com.riwi.evolvia.application.ports.input.LimitationUseCases;
import com.riwi.evolvia.application.ports.input.ProfileConfirmationUseCase.ApplyConfirmationsCommand;
import com.riwi.evolvia.application.ports.input.ProfileConfirmationUseCase.ConfirmationResult;
import com.riwi.evolvia.application.ports.input.ProfileConfirmationUseCase.ProposalItem;
import com.riwi.evolvia.application.ports.input.ProfileUseCases;
import com.riwi.evolvia.application.ports.input.ProfileUseCases.ProfileAggregate;
import com.riwi.evolvia.application.service.DomainExceptions.BadRequestException;
import com.riwi.evolvia.application.service.ProfileConfirmationService;
import com.riwi.evolvia.domain.PhysicalProfile;
import com.riwi.evolvia.domain.User;
import com.riwi.evolvia.domain.UserRole;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class ProfileConfirmationServiceTest {
	private ProfileUseCases profileUseCases;
	private AnthropometryUseCases anthropometryUseCases;
	private LimitationUseCases limitationUseCases;
	private ProfileConfirmationService service;

	@BeforeEach
	void setUp() {
		profileUseCases = mock(ProfileUseCases.class);
		anthropometryUseCases = mock(AnthropometryUseCases.class);
		limitationUseCases = mock(LimitationUseCases.class);
		service = new ProfileConfirmationService(profileUseCases, anthropometryUseCases, limitationUseCases);
	}

	private ProfileAggregate sampleAggregate() {
		User user = new User(1, "Atleta Demo", "atleta@evolvia.test", "hash", UserRole.ATLETA,
				true, LocalDate.of(1998, 5, 14), "M", LocalDate.of(2026, 1, 10));
		PhysicalProfile physical = new PhysicalProfile(1, 1, 175.0, 76.0, "MODERADA", null);
		return new ProfileAggregate(user, physical, List.of(), true);
	}

	@Test
	void appliesProfileObjectiveMeasurementAndLimitationProposals() {
		when(profileUseCases.getProfile("1")).thenReturn(sampleAggregate());

		ApplyConfirmationsCommand command = new ApplyConfirmationsCommand(
				"1",
				"conv-1",
				"1.0.0",
				"1.0.0",
				"idem-1",
				List.of(
						new ProposalItem("p1", "USUARIO", "nombre", "Carlos", "string", "Me llamo Carlos", "2026-04-01T10:00:00Z"),
						new ProposalItem("p2", "PERFIL_FISICO", "peso_kg", 74.5, "number", "Peso 74.5", "2026-04-01T10:00:00Z"),
						new ProposalItem("p3", "OBJETIVO", "tipo", "GANAR_MASA", "string", "Quiero ganar masa", "2026-04-01T10:00:00Z"),
						new ProposalItem("p4", "OBJETIVO", "valor_meta", 78, "number", "Meta 78kg", "2026-04-01T10:00:00Z"),
						new ProposalItem("p5", "MEDICION_ANTROPOMETRICA", "peso_kg", "74.5", "number", "74.5kg", "2026-04-01T10:00:00Z"),
						new ProposalItem("p6", "LIMITACION", "zona_corporal", "rodilla izquierda", "string", "Dolor rodilla", "2026-04-01T10:00:00Z"),
						new ProposalItem("p7", "LIMITACION", "severidad", "moderada", "string", "Moderada", "2026-04-01T10:00:00Z")
				)
		);

		ConfirmationResult result = service.applyConfirmations(command);

		assertThat(result.appliedCount()).isEqualTo(7);
		assertThat(result.appliedEntities()).containsExactly(
				"USUARIO", "PERFIL_FISICO", "OBJETIVO", "MEDICION_ANTROPOMETRICA", "LIMITACION"
		);
		verify(profileUseCases).updateProfile(eq("1"), any());
		verify(profileUseCases).createObjective(eq("1"), any());
		verify(anthropometryUseCases).createMeasurement(any(), eq(1), any());
		verify(limitationUseCases).createLimitation(any(), eq(1), any());
	}

	@Test
	void returnsZeroWhenProposalsAreEmpty() {
		ConfirmationResult result = service.applyConfirmations(new ApplyConfirmationsCommand(
				"1", "conv-empty", "1.0.0", "1.0.0", "idem-2", List.of()
		));
		assertThat(result.appliedCount()).isZero();
		assertThat(result.appliedEntities()).isEmpty();
		verify(profileUseCases, never()).getProfile(any());
	}

	@Test
	void rejectsInvalidUserIdAndInvalidPayloads() {
		assertThatThrownBy(() -> service.applyConfirmations(new ApplyConfirmationsCommand(
				"abc", "conv-1", "1.0.0", "1.0.0", null, List.of()
		))).isInstanceOf(BadRequestException.class);

		assertThatThrownBy(() -> service.applyConfirmations(new ApplyConfirmationsCommand(
				"", "conv-1", "1.0.0", "1.0.0", null, List.of()
		))).isInstanceOf(BadRequestException.class);

		when(profileUseCases.getProfile("1")).thenReturn(sampleAggregate());
		assertThatThrownBy(() -> service.applyConfirmations(new ApplyConfirmationsCommand(
				"1", "conv-2", "1.0.0", "1.0.0", null,
				List.of(new ProposalItem("p1", "OBJETIVO", "valor_meta", 70, "number", "ev", "t"))
		))).isInstanceOf(BadRequestException.class);

		assertThatThrownBy(() -> service.applyConfirmations(new ApplyConfirmationsCommand(
				"1", "conv-3", "1.0.0", "1.0.0", null,
				List.of(new ProposalItem("p1", "LIMITACION", "severidad", "LEVE", "string", "ev", "t"))
		))).isInstanceOf(BadRequestException.class);

		assertThatThrownBy(() -> service.applyConfirmations(new ApplyConfirmationsCommand(
				"1", "conv-4", "1.0.0", "1.0.0", null,
				List.of(new ProposalItem("p1", "PERFIL_FISICO", "peso_kg", "no-num", "number", "ev", "t"))
		))).isInstanceOf(BadRequestException.class);

		assertThatThrownBy(() -> service.applyConfirmations(new ApplyConfirmationsCommand(
				"1", "conv-5", "1.0.0", "1.0.0", null,
				List.of(new ProposalItem("p1", "USUARIO", "fecha_nacimiento", "bad-date", "date", "ev", "t"))
		))).isInstanceOf(BadRequestException.class);
	}
}

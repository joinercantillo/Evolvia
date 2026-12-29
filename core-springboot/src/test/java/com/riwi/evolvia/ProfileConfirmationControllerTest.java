package com.riwi.evolvia;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.riwi.evolvia.application.ports.input.ProfileConfirmationUseCase;
import com.riwi.evolvia.application.ports.input.ProfileConfirmationUseCase.ConfirmationResult;
import com.riwi.evolvia.infrastructure.web.controller.ProfileConfirmationController;
import com.riwi.evolvia.infrastructure.web.dto.ProfileConfirmationDtos.ProfileConfirmationRequest;
import com.riwi.evolvia.infrastructure.web.dto.ProfileConfirmationDtos.ProfileConfirmationResponse;
import com.riwi.evolvia.infrastructure.web.dto.ProfileConfirmationDtos.ProposalPayload;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

class ProfileConfirmationControllerTest {
	@Test
	void delegatesConfirmationsAndReturnsOk() {
		ProfileConfirmationUseCase useCase = mock(ProfileConfirmationUseCase.class);
		Instant now = Instant.parse("2026-04-01T12:00:00Z");
		when(useCase.applyConfirmations(any())).thenReturn(
				new ConfirmationResult("1", "conv-1", 1, List.of("PERFIL_FISICO"), now)
		);

		ProfileConfirmationController controller = new ProfileConfirmationController(useCase);
		ProfileConfirmationRequest request = new ProfileConfirmationRequest(
				"1",
				"conv-1",
				"1.0.0",
				"1.0.0",
				List.of(new ProposalPayload("p1", "PERFIL_FISICO", "peso_kg", 75.0, "number", "75 kg", "2026-04-01T11:59:00Z"))
		);

		ResponseEntity<ProfileConfirmationResponse> response = controller.confirmProfileData("idem-1", request);

		assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
		assertThat(response.getBody()).isNotNull();
		assertThat(response.getBody().appliedCount()).isEqualTo(1);
		assertThat(response.getBody().appliedEntities()).containsExactly("PERFIL_FISICO");
		verify(useCase).applyConfirmations(any());
	}
}

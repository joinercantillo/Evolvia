package com.riwi.evolvia;

import com.riwi.evolvia.application.ports.input.ProgramUseCases;
import com.riwi.evolvia.application.ports.input.ProgramUseCases.AiMetadataInput;
import com.riwi.evolvia.application.ports.input.ProgramUseCases.ProgramListResult;
import com.riwi.evolvia.application.ports.input.ProgramUseCases.ProgramResult;
import com.riwi.evolvia.application.ports.input.ProgramUseCases.RecommendationBatchResult;
import com.riwi.evolvia.application.ports.input.ProgramUseCases.RecommendationListResult;
import com.riwi.evolvia.application.ports.input.ProgramUseCases.RecommendationSummaryResult;
import com.riwi.evolvia.application.service.DomainExceptions.BadRequestException;
import com.riwi.evolvia.domain.ProgramOrigin;
import com.riwi.evolvia.domain.ProgramValidationStatus;
import com.riwi.evolvia.domain.TrainingProgramModels.AiRecommendation;
import com.riwi.evolvia.domain.TrainingProgramModels.ProgramSession;
import com.riwi.evolvia.domain.TrainingProgramModels.ProgramWeek;
import com.riwi.evolvia.domain.TrainingProgramModels.SessionExerciseDetail;
import com.riwi.evolvia.domain.TrainingProgramModels.TrainingProgram;
import com.riwi.evolvia.infrastructure.web.controller.ProgramController;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.AiMetadataDto;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.CreateProgramRequest;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.CreateRecommendationRequest;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.DecideRecommendationRequest;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.ExercisePlanRequest;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.ProgramDetailResponse;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.ProgramListResponse;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.ProposalRequest;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.RecommendationBatchResponse;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.RecommendationListResponse;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.RecommendationSummaryResponse;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.SessionPlanRequest;
import com.riwi.evolvia.infrastructure.web.dto.ProgramDtos.WeekPlanRequest;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProgramControllerUnitTests {
	@Mock
	private ProgramUseCases useCases;

	private ProgramController controller;

	private final TrainingProgram sampleProgram = new TrainingProgram(
			101,
			1,
			null,
			20,
			"Plan Fuerza Base",
			LocalDate.of(2026, 4, 6),
			LocalDate.of(2026, 4, 19),
			ProgramOrigin.MANUAL,
			ProgramValidationStatus.BORRADOR,
			false,
			List.of(new ProgramWeek(
					10,
					1,
					"Enfoque base",
					List.of(new ProgramSession(
							100,
							LocalDateTime.of(2026, 4, 6, 8, 0),
							"PLANIFICADA",
							45,
							List.of(new SessionExerciseDetail(
									1000, 1, "Puente de glúteo", "gluteos", "PRINCIPIANTE",
									"SIN_EQUIPO", "CASA_SIN_EQUIPO", 3, 12, 0.0, 60
							))
					))
			))
	);

	@BeforeEach
	void setUp() {
		controller = new ProgramController(useCases);
	}

	@Test
	void programEndpointsMapRequestsAndResponses() {
		ProgramResult programResult = new ProgramResult(sampleProgram, "1.0.0", "Disclaimer");
		when(useCases.createProgram(any(), eq(1), any())).thenReturn(programResult);
		when(useCases.listPrograms(any(), eq(1)))
				.thenReturn(new ProgramListResult(1, "1.0.0", 0, "Disclaimer", List.of(sampleProgram)));
		when(useCases.getProgram(any(), eq(1), eq(101))).thenReturn(programResult);
		when(useCases.activateProgram(any(), eq(1), eq(101))).thenReturn(programResult);

		CreateProgramRequest req = new CreateProgramRequest(
				20, null, "Plan Fuerza Base", LocalDate.of(2026, 4, 6), LocalDate.of(2026, 4, 19),
				"MANUAL", "1.0.0",
				List.of(new WeekPlanRequest(1, "Enfoque base", List.of(
						new SessionPlanRequest(null, 1, 45, List.of(
								new ExercisePlanRequest(1, 3, 12, 0.0, 60, null)
						))
				)))
		);

		ResponseEntity<ProgramDetailResponse> created = controller.createProgram("1", "ATLETA", 1, req);
		assertThat(created.getStatusCode()).isEqualTo(HttpStatus.CREATED);
		assertThat(created.getBody()).isNotNull();
		assertThat(created.getBody().id()).isEqualTo(101);

		ProgramListResponse listed = controller.listPrograms("1", "ATLETA", 1);
		assertThat(listed.items()).hasSize(1);
		assertThat(listed.items().get(0).sessionsCount()).isEqualTo(1);

		ProgramDetailResponse detail = controller.getProgram("1", "ATLETA", 1, 101);
		assertThat(detail.weeks()).hasSize(1);

		ProgramDetailResponse activated = controller.activateProgram("1", "ATLETA", 1, 101);
		assertThat(activated.id()).isEqualTo(101);
	}

	@Test
	void recommendationEndpointsMapRequestsAndResponses() {
		Instant now = Instant.parse("2026-04-01T18:00:00Z");
		AiRecommendation rec = new AiRecommendation(
				501, 1, null, null, 1, 101, "INCLUIR_EN_SESION", 0.9,
				"PENDIENTE_VALIDACION", LocalDateTime.of(2026, 4, 1, 18, 0)
		);
		RecommendationBatchResult batch = new RecommendationBatchResult(
				sampleProgram,
				List.of(rec),
				"1.0.0",
				now,
				new AiMetadataInput("gemini", "gemini-2.5-flash", "1.0.0"),
				"Advertencia IA"
		);
		RecommendationSummaryResult summary = new RecommendationSummaryResult(
				501, 101, "Plan Fuerza Base", 1, "PENDIENTE_VALIDACION", false, now
		);

		when(useCases.createAiRecommendation(any(), eq(1), any())).thenReturn(batch);
		when(useCases.listRecommendations(any(), eq(1)))
				.thenReturn(new RecommendationListResult(List.of(summary), 1));
		when(useCases.getRecommendation(any(), eq(1), eq(501))).thenReturn(summary);
		when(useCases.decideRecommendation(any(), eq(1), eq(501), any())).thenReturn(summary);

		CreateRecommendationRequest req = new CreateRecommendationRequest(
				20,
				"1.0.0",
				List.of(),
				new AiMetadataDto("gemini", "gemini-2.5-flash", "1.0.0"),
				new ProposalRequest("Plan IA", 1, 0.9, "Motivo", List.of())
		);
		ResponseEntity<RecommendationBatchResponse> created = controller.createRecommendation("1", "ATLETA", 1, req);
		assertThat(created.getStatusCode()).isEqualTo(HttpStatus.CREATED);
		assertThat(created.getBody()).isNotNull();
		assertThat(created.getBody().recommendations()).hasSize(1);

		RecommendationListResponse list = controller.listRecommendations("1", "ATLETA", 1);
		assertThat(list.total()).isEqualTo(1);

		RecommendationSummaryResponse one = controller.getRecommendation("1", "ATLETA", 1, 501);
		assertThat(one.id()).isEqualTo(501);

		RecommendationSummaryResponse decided = controller.decideRecommendation(
				"1", "ATLETA", 1, 501, new DecideRecommendationRequest("APROBADA", "OK")
		);
		assertThat(decided.programId()).isEqualTo(101);
	}

	@Test
	void invalidActorHeadersThrowBadRequest() {
		assertThatThrownBy(() -> controller.listPrograms("", "ATLETA", 1))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> controller.listPrograms("abc", "ATLETA", 1))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> controller.listPrograms("0", "ATLETA", 1))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> controller.listPrograms("1", "DESCONOCIDO", 1))
				.isInstanceOf(BadRequestException.class);
	}
}

package com.riwi.evolvia;

import com.riwi.evolvia.application.ports.output.ExerciseRepositoryPort;
import com.riwi.evolvia.domain.Exercise;
import com.riwi.evolvia.domain.ProgramOrigin;
import com.riwi.evolvia.domain.ProgramValidationStatus;
import com.riwi.evolvia.domain.TrainingProgramModels.AiRecommendation;
import com.riwi.evolvia.domain.TrainingProgramModels.ProgramSession;
import com.riwi.evolvia.domain.TrainingProgramModels.ProgramWeek;
import com.riwi.evolvia.domain.TrainingProgramModels.SessionExerciseDetail;
import com.riwi.evolvia.domain.TrainingProgramModels.TrainingProgram;
import com.riwi.evolvia.infrastructure.jpa.adapter.ProgramRepositoryAdapter;
import com.riwi.evolvia.infrastructure.jpa.entity.DetalleSesionEntity;
import com.riwi.evolvia.infrastructure.jpa.entity.ProgramaEntrenamientoEntity;
import com.riwi.evolvia.infrastructure.jpa.entity.RecomendacionIaEntity;
import com.riwi.evolvia.infrastructure.jpa.entity.SemanaProgramaEntity;
import com.riwi.evolvia.infrastructure.jpa.entity.SesionEntrenamientoEntity;
import com.riwi.evolvia.infrastructure.jpa.repository.DetalleSesionJpaRepository;
import com.riwi.evolvia.infrastructure.jpa.repository.ProgramaEntrenamientoJpaRepository;
import com.riwi.evolvia.infrastructure.jpa.repository.RecomendacionIaJpaRepository;
import com.riwi.evolvia.infrastructure.jpa.repository.SemanaProgramaJpaRepository;
import com.riwi.evolvia.infrastructure.jpa.repository.SesionEntrenamientoJpaRepository;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProgramRepositoryAdapterUnitTests {
	@Mock
	private ProgramaEntrenamientoJpaRepository programRepository;
	@Mock
	private SemanaProgramaJpaRepository weekRepository;
	@Mock
	private SesionEntrenamientoJpaRepository sessionRepository;
	@Mock
	private DetalleSesionJpaRepository detailRepository;
	@Mock
	private RecomendacionIaJpaRepository recommendationRepository;
	@Mock
	private ExerciseRepositoryPort exerciseRepository;

	private ProgramRepositoryAdapter adapter;

	private final Exercise safeExercise = new Exercise(
			1, "Puente de glúteo", "gluteos", "PRINCIPIANTE", "Desc", "Técnica"
	);

	@BeforeEach
	void setUp() {
		adapter = new ProgramRepositoryAdapter(
				programRepository,
				weekRepository,
				sessionRepository,
				detailRepository,
				recommendationRepository,
				exerciseRepository
		);
	}

	@Test
	void saveAndLoadProgramTreeWorksEndToEnd() {
		when(exerciseRepository.findAll()).thenReturn(List.of(safeExercise));
		when(programRepository.save(any())).thenAnswer(inv -> {
			ProgramaEntrenamientoEntity e = inv.getArgument(0);
			e.setId(101);
			return e;
		});
		when(weekRepository.save(any())).thenAnswer(inv -> {
			SemanaProgramaEntity e = inv.getArgument(0);
			e.setId(201);
			return e;
		});
		when(sessionRepository.save(any())).thenAnswer(inv -> {
			SesionEntrenamientoEntity e = inv.getArgument(0);
			e.setId(301);
			return e;
		});
		when(detailRepository.save(any())).thenAnswer(inv -> {
			DetalleSesionEntity e = inv.getArgument(0);
			e.setId(401);
			return e;
		});

		TrainingProgram input = new TrainingProgram(
				null, 1, null, 20, "Plan Base",
				LocalDate.of(2026, 4, 6), LocalDate.of(2026, 4, 19),
				ProgramOrigin.MANUAL, ProgramValidationStatus.BORRADOR, false,
				List.of(new ProgramWeek(
						null, 1, "Enfoque base",
						List.of(new ProgramSession(
								null, LocalDateTime.of(2026, 4, 6, 8, 0), "PLANIFICADA", 45,
								List.of(new SessionExerciseDetail(
										null, 1, "Puente de glúteo", "gluteos", "PRINCIPIANTE",
										"SIN_EQUIPO", "CASA_SIN_EQUIPO", 3, 12, 0.0, 60
								))
						))
				))
		);

		TrainingProgram saved = adapter.saveProgramTree(input);
		assertThat(saved.id()).isEqualTo(101);
		assertThat(saved.weeks().get(0).sessions().get(0).exercises().get(0).detailId()).isEqualTo(401);

		ProgramaEntrenamientoEntity storedProgram = new ProgramaEntrenamientoEntity();
		storedProgram.setId(101);
		storedProgram.setUserId(1);
		storedProgram.setObjectiveId(20);
		storedProgram.setName("Plan Base");
		storedProgram.setStartDate(LocalDate.of(2026, 4, 6));
		storedProgram.setOrigin("MANUAL");
		storedProgram.setValidationStatus("ACTIVO");

		SemanaProgramaEntity storedWeek = new SemanaProgramaEntity();
		storedWeek.setId(201);
		storedWeek.setProgramId(101);
		storedWeek.setWeekNumber(1);
		storedWeek.setFocus("Enfoque base");

		SesionEntrenamientoEntity storedSession = new SesionEntrenamientoEntity();
		storedSession.setId(301);
		storedSession.setWeekId(201);
		storedSession.setUserId(1);
		storedSession.setScheduledAt(LocalDateTime.of(2026, 4, 6, 8, 0));
		storedSession.setStatus("PLANIFICADA");
		storedSession.setDurationMin(45);

		DetalleSesionEntity storedDetail = new DetalleSesionEntity();
		storedDetail.setId(401);
		storedDetail.setSessionId(301);
		storedDetail.setExerciseId(1);
		storedDetail.setSets(3);
		storedDetail.setReps(12);
		storedDetail.setRestSeconds(60);

		when(programRepository.findByUserIdOrderByIdDesc(1)).thenReturn(List.of(storedProgram));
		when(programRepository.findByIdAndUserId(101, 1)).thenReturn(Optional.of(storedProgram));
		when(weekRepository.findByProgramIdOrderByWeekNumberAsc(101)).thenReturn(List.of(storedWeek));
		when(sessionRepository.findByWeekIdOrderByScheduledAtAscIdAsc(201)).thenReturn(List.of(storedSession));
		when(detailRepository.findBySessionIdOrderByIdAsc(301)).thenReturn(List.of(storedDetail));

		assertThat(adapter.findProgramsByUserId(1)).hasSize(1);
		assertThat(adapter.findProgramByIdAndUserId(101, 1)).isPresent();

		when(programRepository.findById(101)).thenReturn(Optional.of(storedProgram));
		adapter.updateProgramStatus(101, ProgramValidationStatus.APROBADO);
		assertThat(storedProgram.getValidationStatus()).isEqualTo("APROBADO");

		ProgramaEntrenamientoEntity otherActive = new ProgramaEntrenamientoEntity();
		otherActive.setId(99);
		otherActive.setValidationStatus("ACTIVO");
		when(programRepository.findByUserIdAndValidationStatus(1, "ACTIVO"))
				.thenReturn(List.of(otherActive, storedProgram));
		adapter.archiveActiveProgramsExcept(1, 101);
		assertThat(otherActive.getValidationStatus()).isEqualTo("ARCHIVADO");
	}

	@Test
	void recommendationPersistenceOperationsWork() {
		RecomendacionIaEntity recEntity = new RecomendacionIaEntity();
		recEntity.setId(501);
		recEntity.setUserId(1);
		recEntity.setExerciseId(1);
		recEntity.setProgramId(101);
		recEntity.setSuggestedAction("INCLUIR");
		recEntity.setConfidence(0.85);
		recEntity.setValidationStatus("PENDIENTE_VALIDACION");
		recEntity.setGeneratedAt(LocalDateTime.of(2026, 4, 1, 18, 0));

		when(recommendationRepository.save(any())).thenReturn(recEntity);
		when(recommendationRepository.findByUserIdOrderByGeneratedAtDescIdDesc(1)).thenReturn(List.of(recEntity));
		when(recommendationRepository.findByIdAndUserId(501, 1)).thenReturn(Optional.of(recEntity));
		when(recommendationRepository.findById(501)).thenReturn(Optional.of(recEntity));
		when(recommendationRepository.findByProgramId(101)).thenReturn(List.of(recEntity));

		List<AiRecommendation> saved = adapter.saveRecommendations(List.of(
				new AiRecommendation(null, 1, null, null, 1, 101, "INCLUIR", 0.85, "PENDIENTE_VALIDACION", null)
		));
		assertThat(saved).hasSize(1);
		assertThat(adapter.findRecommendationsByUserId(1)).hasSize(1);
		assertThat(adapter.findRecommendationByIdAndUserId(501, 1)).isPresent();
		assertThat(adapter.findRecommendationsByProgramId(101)).hasSize(1);

		AiRecommendation updated = adapter.updateRecommendationStatus(501, "APROBADA");
		assertThat(updated.validationStatus()).isEqualTo("APROBADA");
		verify(recommendationRepository).findById(501);
	}
}

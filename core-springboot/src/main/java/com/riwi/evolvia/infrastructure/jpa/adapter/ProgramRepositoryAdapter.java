package com.riwi.evolvia.infrastructure.jpa.adapter;

import com.riwi.evolvia.application.ports.output.ExerciseRepositoryPort;
import com.riwi.evolvia.application.ports.output.ProgramRepositoryPort;
import com.riwi.evolvia.domain.Exercise;
import com.riwi.evolvia.domain.ProgramOrigin;
import com.riwi.evolvia.domain.ProgramValidationStatus;
import com.riwi.evolvia.domain.TrainingProgramModels.AiRecommendation;
import com.riwi.evolvia.domain.TrainingProgramModels.ProgramSession;
import com.riwi.evolvia.domain.TrainingProgramModels.ProgramWeek;
import com.riwi.evolvia.domain.TrainingProgramModels.SessionExerciseDetail;
import com.riwi.evolvia.domain.TrainingProgramModels.TrainingProgram;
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
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

@Component
public class ProgramRepositoryAdapter implements ProgramRepositoryPort {
	private final ProgramaEntrenamientoJpaRepository programRepository;
	private final SemanaProgramaJpaRepository weekRepository;
	private final SesionEntrenamientoJpaRepository sessionRepository;
	private final DetalleSesionJpaRepository detailRepository;
	private final RecomendacionIaJpaRepository recommendationRepository;
	private final ExerciseRepositoryPort exerciseRepository;

	public ProgramRepositoryAdapter(
			ProgramaEntrenamientoJpaRepository programRepository,
			SemanaProgramaJpaRepository weekRepository,
			SesionEntrenamientoJpaRepository sessionRepository,
			DetalleSesionJpaRepository detailRepository,
			RecomendacionIaJpaRepository recommendationRepository,
			ExerciseRepositoryPort exerciseRepository
	) {
		this.programRepository = programRepository;
		this.weekRepository = weekRepository;
		this.sessionRepository = sessionRepository;
		this.detailRepository = detailRepository;
		this.recommendationRepository = recommendationRepository;
		this.exerciseRepository = exerciseRepository;
	}

	@Override
	public TrainingProgram saveProgramTree(TrainingProgram program) {
		ProgramaEntrenamientoEntity entity = new ProgramaEntrenamientoEntity();
		entity.setUserId(program.userId());
		entity.setTrainerId(program.trainerId());
		entity.setObjectiveId(program.objectiveId());
		entity.setName(program.name());
		entity.setStartDate(program.startDate());
		entity.setEndDate(program.endDate());
		entity.setOrigin(program.origin().name());
		entity.setValidationStatus(program.validationStatus().name());
		ProgramaEntrenamientoEntity savedProgram = programRepository.save(entity);

		Map<Integer, Exercise> exerciseIndex = indexExercises();
		List<ProgramWeek> savedWeeks = new ArrayList<>();
		for (ProgramWeek week : program.weeks()) {
			SemanaProgramaEntity weekEntity = new SemanaProgramaEntity();
			weekEntity.setProgramId(savedProgram.getId());
			weekEntity.setWeekNumber(week.weekNumber());
			weekEntity.setFocus(week.focus());
			SemanaProgramaEntity savedWeek = weekRepository.save(weekEntity);

			List<ProgramSession> savedSessions = new ArrayList<>();
			for (ProgramSession session : week.sessions()) {
				SesionEntrenamientoEntity sessionEntity = new SesionEntrenamientoEntity();
				sessionEntity.setWeekId(savedWeek.getId());
				sessionEntity.setUserId(program.userId());
				sessionEntity.setScheduledAt(session.scheduledAt());
				sessionEntity.setStatus(session.status());
				sessionEntity.setDurationMin(session.durationMin());
				SesionEntrenamientoEntity savedSession = sessionRepository.save(sessionEntity);

				List<SessionExerciseDetail> savedDetails = new ArrayList<>();
				for (SessionExerciseDetail detail : session.exercises()) {
					DetalleSesionEntity detailEntity = new DetalleSesionEntity();
					detailEntity.setSessionId(savedSession.getId());
					detailEntity.setExerciseId(detail.exerciseId());
					detailEntity.setSets(detail.sets());
					detailEntity.setReps(detail.reps());
					detailEntity.setLoadKg(detail.loadKg());
					detailEntity.setRestSeconds(detail.restSeconds());
					DetalleSesionEntity savedDetail = detailRepository.save(detailEntity);
					savedDetails.add(toSessionExerciseDetail(savedDetail, exerciseIndex.get(savedDetail.getExerciseId())));
				}

				savedSessions.add(new ProgramSession(
						savedSession.getId(),
						savedSession.getScheduledAt(),
						savedSession.getStatus(),
						savedSession.getDurationMin(),
						savedDetails
				));
			}

			savedWeeks.add(new ProgramWeek(
					savedWeek.getId(),
					savedWeek.getWeekNumber(),
					savedWeek.getFocus(),
					savedSessions
			));
		}

		return toTrainingProgram(savedProgram, savedWeeks);
	}

	@Override
	public List<TrainingProgram> findProgramsByUserId(Integer userId) {
		Map<Integer, Exercise> exerciseIndex = indexExercises();
		return programRepository.findByUserIdOrderByIdDesc(userId).stream()
				.map(entity -> loadProgramTree(entity, exerciseIndex))
				.toList();
	}

	@Override
	public Optional<TrainingProgram> findProgramByIdAndUserId(Integer programId, Integer userId) {
		Map<Integer, Exercise> exerciseIndex = indexExercises();
		return programRepository.findByIdAndUserId(programId, userId)
				.map(entity -> loadProgramTree(entity, exerciseIndex));
	}

	@Override
	public void updateProgramStatus(Integer programId, ProgramValidationStatus status) {
		programRepository.findById(programId).ifPresent(entity -> {
			entity.setValidationStatus(status.name());
			programRepository.save(entity);
		});
	}

	@Override
	public void archiveActiveProgramsExcept(Integer userId, Integer activeProgramId) {
		List<ProgramaEntrenamientoEntity> actives = programRepository.findByUserIdAndValidationStatus(
				userId,
				ProgramValidationStatus.ACTIVO.name()
		);
		for (ProgramaEntrenamientoEntity active : actives) {
			if (!active.getId().equals(activeProgramId)) {
				active.setValidationStatus(ProgramValidationStatus.ARCHIVADO.name());
				programRepository.save(active);
			}
		}
	}

	@Override
	public List<AiRecommendation> saveRecommendations(List<AiRecommendation> recommendations) {
		List<AiRecommendation> saved = new ArrayList<>();
		for (AiRecommendation item : recommendations) {
			RecomendacionIaEntity entity = new RecomendacionIaEntity();
			entity.setUserId(item.userId());
			entity.setTrainerId(item.trainerId());
			entity.setLimitationId(item.limitationId());
			entity.setExerciseId(item.exerciseId());
			entity.setProgramId(item.programId());
			entity.setSuggestedAction(item.suggestedAction());
			entity.setConfidence(item.confidence());
			entity.setValidationStatus(item.validationStatus());
			entity.setGeneratedAt(item.generatedAt() != null ? item.generatedAt() : LocalDateTime.now());
			saved.add(toRecommendation(recommendationRepository.save(entity)));
		}
		return saved;
	}

	@Override
	public List<AiRecommendation> findRecommendationsByUserId(Integer userId) {
		return recommendationRepository.findByUserIdOrderByGeneratedAtDescIdDesc(userId).stream()
				.map(this::toRecommendation)
				.toList();
	}

	@Override
	public Optional<AiRecommendation> findRecommendationByIdAndUserId(Integer recommendationId, Integer userId) {
		return recommendationRepository.findByIdAndUserId(recommendationId, userId)
				.map(this::toRecommendation);
	}

	@Override
	public AiRecommendation updateRecommendationStatus(Integer recommendationId, String status) {
		RecomendacionIaEntity entity = recommendationRepository.findById(recommendationId)
				.orElseThrow();
		entity.setValidationStatus(status);
		return toRecommendation(recommendationRepository.save(entity));
	}

	@Override
	public List<AiRecommendation> findRecommendationsByProgramId(Integer programId) {
		return recommendationRepository.findByProgramId(programId).stream()
				.map(this::toRecommendation)
				.toList();
	}

	private TrainingProgram loadProgramTree(
			ProgramaEntrenamientoEntity entity,
			Map<Integer, Exercise> exerciseIndex
	) {
		List<ProgramWeek> weeks = weekRepository.findByProgramIdOrderByWeekNumberAsc(entity.getId()).stream()
				.map(weekEntity -> {
					List<ProgramSession> sessions = sessionRepository
							.findByWeekIdOrderByScheduledAtAscIdAsc(weekEntity.getId())
							.stream()
							.map(sessionEntity -> {
								List<SessionExerciseDetail> details = detailRepository
										.findBySessionIdOrderByIdAsc(sessionEntity.getId())
										.stream()
										.map(detailEntity -> toSessionExerciseDetail(
												detailEntity,
												exerciseIndex.get(detailEntity.getExerciseId())
										))
										.toList();
								return new ProgramSession(
										sessionEntity.getId(),
										sessionEntity.getScheduledAt(),
										sessionEntity.getStatus(),
										sessionEntity.getDurationMin(),
										details
								);
							})
							.toList();
					return new ProgramWeek(
							weekEntity.getId(),
							weekEntity.getWeekNumber(),
							weekEntity.getFocus(),
							sessions
					);
				})
				.toList();
		return toTrainingProgram(entity, weeks);
	}

	private Map<Integer, Exercise> indexExercises() {
		return exerciseRepository.findAll().stream()
				.collect(Collectors.toMap(Exercise::id, Function.identity(), (left, right) -> left));
	}

	private SessionExerciseDetail toSessionExerciseDetail(DetalleSesionEntity entity, Exercise exercise) {
		return new SessionExerciseDetail(
				entity.getId(),
				entity.getExerciseId(),
				exercise != null ? exercise.name() : "Ejercicio #" + entity.getExerciseId(),
				exercise != null ? exercise.muscleGroup() : null,
				exercise != null ? exercise.difficultyLevel() : null,
				exercise != null ? exercise.equipment() : null,
				exercise != null ? exercise.environment() : null,
				entity.getSets(),
				entity.getReps(),
				entity.getLoadKg(),
				entity.getRestSeconds()
		);
	}

	private TrainingProgram toTrainingProgram(ProgramaEntrenamientoEntity entity, List<ProgramWeek> weeks) {
		ProgramOrigin origin = ProgramOrigin.tryParse(entity.getOrigin()).orElse(ProgramOrigin.MANUAL);
		ProgramValidationStatus status = ProgramValidationStatus.tryParse(entity.getValidationStatus())
				.orElse(ProgramValidationStatus.BORRADOR);
		return new TrainingProgram(
				entity.getId(),
				entity.getUserId(),
				entity.getTrainerId(),
				entity.getObjectiveId(),
				entity.getName(),
				entity.getStartDate(),
				entity.getEndDate(),
				origin,
				status,
				status == ProgramValidationStatus.PENDIENTE_VALIDACION,
				weeks
		);
	}

	private AiRecommendation toRecommendation(RecomendacionIaEntity entity) {
		return new AiRecommendation(
				entity.getId(),
				entity.getUserId(),
				entity.getTrainerId(),
				entity.getLimitationId(),
				entity.getExerciseId(),
				entity.getProgramId(),
				entity.getSuggestedAction(),
				entity.getConfidence(),
				entity.getValidationStatus(),
				entity.getGeneratedAt()
		);
	}
}

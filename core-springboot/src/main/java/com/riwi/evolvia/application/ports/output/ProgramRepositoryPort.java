package com.riwi.evolvia.application.ports.output;

import com.riwi.evolvia.domain.ProgramValidationStatus;
import com.riwi.evolvia.domain.TrainingProgramModels.AiRecommendation;
import com.riwi.evolvia.domain.TrainingProgramModels.TrainingProgram;
import java.util.List;
import java.util.Optional;

public interface ProgramRepositoryPort {
	TrainingProgram saveProgramTree(TrainingProgram program);

	List<TrainingProgram> findProgramsByUserId(Integer userId);

	Optional<TrainingProgram> findProgramByIdAndUserId(Integer programId, Integer userId);

	void updateProgramStatus(Integer programId, ProgramValidationStatus status);

	void archiveActiveProgramsExcept(Integer userId, Integer activeProgramId);

	List<AiRecommendation> saveRecommendations(List<AiRecommendation> recommendations);

	List<AiRecommendation> findRecommendationsByUserId(Integer userId);

	Optional<AiRecommendation> findRecommendationByIdAndUserId(Integer recommendationId, Integer userId);

	AiRecommendation updateRecommendationStatus(Integer recommendationId, String status);

	List<AiRecommendation> findRecommendationsByProgramId(Integer programId);
}

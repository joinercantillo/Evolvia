package com.riwi.evolvia.application.ports.input;

import com.riwi.evolvia.domain.Objective;
import com.riwi.evolvia.domain.PhysicalProfile;
import com.riwi.evolvia.domain.User;
import java.time.LocalDate;
import java.util.List;

public interface ProfileUseCases {
	ProfileAggregate getProfile(String userId);

	ProfileAggregate completeOnboarding(String userId, OnboardingCommand command);

	ProfileAggregate updateProfile(String userId, UpdateProfileCommand command);

	List<Objective> listObjectives(String userId);

	Objective createObjective(String userId, ObjectiveCommand command);

	Objective updateObjective(String userId, String objectiveId, ObjectiveCommand command);

	void deleteObjective(String userId, String objectiveId);

	record PersonalDataCommand(String name, LocalDate birthDate, String gender) {
	}

	record PhysicalProfileCommand(
			Double heightCm,
			Double weightKg,
			String activityLevel,
			String medicalConditions
	) {
	}

	record ObjectiveCommand(
			String type,
			Double targetValue,
			LocalDate deadline,
			String status
	) {
	}

	record OnboardingCommand(
			PersonalDataCommand personal,
			PhysicalProfileCommand physical,
			ObjectiveCommand objective,
			boolean consentAccepted
	) {
	}

	record UpdateProfileCommand(
			PersonalDataCommand personal,
			PhysicalProfileCommand physical
	) {
	}

	record ProfileAggregate(
			User user,
			PhysicalProfile physicalProfile,
			List<Objective> objectives,
			boolean onboardingCompleted
	) {
	}
}


package com.riwi.evolvia.infrastructure.web.controller;

import com.riwi.evolvia.application.ports.input.ProfileUseCases;
import com.riwi.evolvia.application.ports.input.ProfileUseCases.ObjectiveCommand;
import com.riwi.evolvia.application.ports.input.ProfileUseCases.OnboardingCommand;
import com.riwi.evolvia.application.ports.input.ProfileUseCases.PersonalDataCommand;
import com.riwi.evolvia.application.ports.input.ProfileUseCases.PhysicalProfileCommand;
import com.riwi.evolvia.application.ports.input.ProfileUseCases.ProfileAggregate;
import com.riwi.evolvia.application.ports.input.ProfileUseCases.UpdateProfileCommand;
import com.riwi.evolvia.domain.Objective;
import com.riwi.evolvia.domain.PhysicalProfile;
import com.riwi.evolvia.domain.User;
import com.riwi.evolvia.infrastructure.web.dto.ProfileDtos.ObjectiveRequest;
import com.riwi.evolvia.infrastructure.web.dto.ProfileDtos.ObjectiveResponse;
import com.riwi.evolvia.infrastructure.web.dto.ProfileDtos.OnboardingRequest;
import com.riwi.evolvia.infrastructure.web.dto.ProfileDtos.PersonalDataDto;
import com.riwi.evolvia.infrastructure.web.dto.ProfileDtos.PhysicalProfileRequest;
import com.riwi.evolvia.infrastructure.web.dto.ProfileDtos.PhysicalProfileResponse;
import com.riwi.evolvia.infrastructure.web.dto.ProfileDtos.ProfileAggregateResponse;
import com.riwi.evolvia.infrastructure.web.dto.ProfileDtos.UpdateProfileRequest;
import com.riwi.evolvia.infrastructure.web.dto.ProfileDtos.UserProfileResponse;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/internal/users/{userId}")
public class ProfileController {
	private final ProfileUseCases profileUseCases;

	public ProfileController(ProfileUseCases profileUseCases) {
		this.profileUseCases = profileUseCases;
	}

	@GetMapping("/profile")
	public ProfileAggregateResponse getProfile(@PathVariable String userId) {
		return toResponse(profileUseCases.getProfile(userId));
	}

	@PutMapping("/onboarding")
	public ProfileAggregateResponse completeOnboarding(
			@PathVariable String userId,
			@Valid @RequestBody OnboardingRequest request
	) {
		OnboardingCommand command = new OnboardingCommand(
				toPersonalCommand(request.personal()),
				toPhysicalCommand(request.physical()),
				toObjectiveCommand(request.objective()),
				Boolean.TRUE.equals(request.consentAccepted())
		);
		return toResponse(profileUseCases.completeOnboarding(userId, command));
	}

	@PatchMapping("/profile")
	public ProfileAggregateResponse updateProfile(
			@PathVariable String userId,
			@Valid @RequestBody UpdateProfileRequest request
	) {
		UpdateProfileCommand command = new UpdateProfileCommand(
				toPersonalCommand(request.personal()),
				toPhysicalCommand(request.physical())
		);
		return toResponse(profileUseCases.updateProfile(userId, command));
	}

	@GetMapping("/objectives")
	public List<ObjectiveResponse> listObjectives(@PathVariable String userId) {
		return profileUseCases.listObjectives(userId).stream()
				.map(this::toObjectiveResponse)
				.toList();
	}

	@PostMapping("/objectives")
	public ResponseEntity<ObjectiveResponse> createObjective(
			@PathVariable String userId,
			@Valid @RequestBody ObjectiveRequest request
	) {
		Objective created = profileUseCases.createObjective(userId, toObjectiveCommand(request));
		return ResponseEntity.status(HttpStatus.CREATED).body(toObjectiveResponse(created));
	}

	@PutMapping("/objectives/{objectiveId}")
	public ObjectiveResponse updateObjective(
			@PathVariable String userId,
			@PathVariable String objectiveId,
			@Valid @RequestBody ObjectiveRequest request
	) {
		return toObjectiveResponse(
				profileUseCases.updateObjective(userId, objectiveId, toObjectiveCommand(request))
		);
	}

	@DeleteMapping("/objectives/{objectiveId}")
	public ResponseEntity<Void> deleteObjective(
			@PathVariable String userId,
			@PathVariable String objectiveId
	) {
		profileUseCases.deleteObjective(userId, objectiveId);
		return ResponseEntity.noContent().build();
	}

	private PersonalDataCommand toPersonalCommand(PersonalDataDto dto) {
		if (dto == null) {
			return null;
		}
		return new PersonalDataCommand(dto.name(), dto.birthDate(), dto.gender());
	}

	private PhysicalProfileCommand toPhysicalCommand(PhysicalProfileRequest dto) {
		if (dto == null) {
			return null;
		}
		return new PhysicalProfileCommand(
				dto.heightCm(),
				dto.weightKg(),
				dto.activityLevel(),
				dto.medicalConditions()
		);
	}

	private ObjectiveCommand toObjectiveCommand(ObjectiveRequest dto) {
		if (dto == null) {
			return null;
		}
		return new ObjectiveCommand(dto.type(), dto.targetValue(), dto.deadline(), dto.status());
	}

	private ProfileAggregateResponse toResponse(ProfileAggregate aggregate) {
		User user = aggregate.user();
		UserProfileResponse userResponse = new UserProfileResponse(
				String.valueOf(user.id()),
				user.name(),
				user.email(),
				user.role(),
				user.birthDate(),
				user.gender(),
				user.registrationDate()
		);
		PhysicalProfile profile = aggregate.physicalProfile();
		PhysicalProfileResponse physicalResponse = profile == null ? null : new PhysicalProfileResponse(
				String.valueOf(profile.id()),
				profile.heightCm(),
				profile.weightKg(),
				profile.activityLevel(),
				profile.medicalConditions()
		);
		List<ObjectiveResponse> objectivesResponse = aggregate.objectives().stream()
				.map(this::toObjectiveResponse)
				.toList();
		return new ProfileAggregateResponse(
				userResponse,
				physicalResponse,
				objectivesResponse,
				aggregate.onboardingCompleted()
		);
	}

	private ObjectiveResponse toObjectiveResponse(Objective objective) {
		return new ObjectiveResponse(
				String.valueOf(objective.id()),
				objective.type(),
				objective.targetValue(),
				objective.deadline(),
				objective.status()
		);
	}
}


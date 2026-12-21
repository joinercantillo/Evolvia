package com.riwi.evolvia.infrastructure.web.dto;

import com.riwi.evolvia.domain.UserRole;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;

public final class ProfileDtos {
	private ProfileDtos() {
	}

	public record PersonalDataDto(
			@Size(min = 2, max = 150) String name,
			LocalDate birthDate,
			@Size(max = 50) String gender
	) {
	}

	public record PhysicalProfileRequest(
			@NotNull @DecimalMin("40.0") @DecimalMax("280.0") Double heightCm,
			@NotNull @DecimalMin("10.0") @DecimalMax("500.0") Double weightKg,
			@NotBlank @Size(max = 100) String activityLevel,
			@Size(max = 2000) String medicalConditions
	) {
	}

	public record ObjectiveRequest(
			@NotBlank @Size(min = 2, max = 100) String type,
			@DecimalMin(value = "0.01") @DecimalMax("10000.0") Double targetValue,
			LocalDate deadline,
			@Size(max = 50) String status
	) {
	}

	public record OnboardingRequest(
			@NotNull @Valid PersonalDataDto personal,
			@NotNull @Valid PhysicalProfileRequest physical,
			@NotNull @Valid ObjectiveRequest objective,
			@NotNull Boolean consentAccepted
	) {
	}

	public record UpdateProfileRequest(
			@Valid PersonalDataDto personal,
			@Valid PhysicalProfileRequest physical
	) {
	}

	public record UserProfileResponse(
			String id,
			String name,
			String email,
			UserRole role,
			LocalDate birthDate,
			String gender,
			LocalDate registrationDate
	) {
	}

	public record PhysicalProfileResponse(
			String id,
			Double heightCm,
			Double weightKg,
			String activityLevel,
			String medicalConditions
	) {
	}

	public record ObjectiveResponse(
			String id,
			String type,
			Double targetValue,
			LocalDate deadline,
			String status
	) {
	}

	public record ProfileAggregateResponse(
			UserProfileResponse user,
			PhysicalProfileResponse physicalProfile,
			List<ObjectiveResponse> objectives,
			boolean onboardingCompleted
	) {
	}
}


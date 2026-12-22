package com.riwi.evolvia.application.service;

import com.riwi.evolvia.application.ports.input.ProfileUseCases;
import com.riwi.evolvia.application.ports.output.ObjectiveRepositoryPort;
import com.riwi.evolvia.application.ports.output.PhysicalProfileRepositoryPort;
import com.riwi.evolvia.application.ports.output.UserRepositoryPort;
import com.riwi.evolvia.application.service.AuthExceptions.BadRequestException;
import com.riwi.evolvia.application.service.ProfileExceptions.ForbiddenException;
import com.riwi.evolvia.application.service.ProfileExceptions.NotFoundException;
import com.riwi.evolvia.domain.ActivityLevel;
import com.riwi.evolvia.domain.Objective;
import com.riwi.evolvia.domain.ObjectiveStatus;
import com.riwi.evolvia.domain.PhysicalProfile;
import com.riwi.evolvia.domain.User;
import java.time.LocalDate;
import java.time.Period;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProfileService implements ProfileUseCases {
	private static final int MIN_AGE = 13;
	private static final int MAX_AGE = 120;
	private static final double MIN_HEIGHT_CM = 40.0;
	private static final double MAX_HEIGHT_CM = 280.0;
	private static final double MIN_WEIGHT_KG = 10.0;
	private static final double MAX_WEIGHT_KG = 500.0;
	private static final double MAX_TARGET_VALUE = 10_000.0;

	private final UserRepositoryPort users;
	private final PhysicalProfileRepositoryPort physicalProfiles;
	private final ObjectiveRepositoryPort objectives;

	public ProfileService(
			UserRepositoryPort users,
			PhysicalProfileRepositoryPort physicalProfiles,
			ObjectiveRepositoryPort objectives
	) {
		this.users = users;
		this.physicalProfiles = physicalProfiles;
		this.objectives = objectives;
	}

	@Override
	@Transactional(readOnly = true)
	public ProfileAggregate getProfile(String userId) {
		User user = requireUser(userId);
		return buildAggregate(user);
	}

	@Override
	@Transactional
	public ProfileAggregate completeOnboarding(String userId, OnboardingCommand command) {
		if (command == null) {
			throw new BadRequestException("Solicitud de onboarding requerida");
		}
		if (!command.consentAccepted()) {
			throw new BadRequestException("Debes aceptar el consentimiento informado antes de guardar tu perfil");
		}
		if (command.personal() == null || command.physical() == null || command.objective() == null) {
			throw new BadRequestException("Datos personales, perfil físico y objetivo son obligatorios para completar el onboarding");
		}

		User user = requireUser(userId);
		User updatedUser = validateAndMergePersonal(user, command.personal(), true);
		PhysicalProfile existingProfile = physicalProfiles.findByUserId(user.id()).orElse(null);
		PhysicalProfile validatedProfile = validateAndBuildPhysical(existingProfile, user.id(), command.physical());
		ObjectiveCommand normalizedObjective = validateObjective(command.objective(), true);

		User savedUser = users.save(updatedUser);
		physicalProfiles.save(validatedProfile);

		List<Objective> existingObjectives = objectives.findByUserId(user.id());
		Integer targetObjectiveId = existingObjectives.stream()
				.filter(o -> ObjectiveStatus.ACTIVO.name().equals(o.status()))
				.map(Objective::id)
				.findFirst()
				.orElse(null);

		objectives.save(new Objective(
				targetObjectiveId,
				user.id(),
				normalizedObjective.type(),
				normalizedObjective.targetValue(),
				normalizedObjective.deadline(),
				normalizedObjective.status()
		));

		return buildAggregate(savedUser);
	}

	@Override
	@Transactional
	public ProfileAggregate updateProfile(String userId, UpdateProfileCommand command) {
		if (command == null || (command.personal() == null && command.physical() == null)) {
			throw new BadRequestException("Debes enviar datos personales o de perfil físico para actualizar");
		}

		User user = requireUser(userId);
		User savedUser = user;
		if (command.personal() != null) {
			User updatedUser = validateAndMergePersonal(user, command.personal(), false);
			savedUser = users.save(updatedUser);
		}
		if (command.physical() != null) {
			PhysicalProfile existingProfile = physicalProfiles.findByUserId(user.id()).orElse(null);
			PhysicalProfile validatedProfile = validateAndBuildPhysical(existingProfile, user.id(), command.physical());
			physicalProfiles.save(validatedProfile);
		}

		return buildAggregate(savedUser);
	}

	@Override
	@Transactional(readOnly = true)
	public List<Objective> listObjectives(String userId) {
		User user = requireUser(userId);
		return objectives.findByUserId(user.id());
	}

	@Override
	@Transactional
	public Objective createObjective(String userId, ObjectiveCommand command) {
		User user = requireUser(userId);
		ObjectiveCommand validated = validateObjective(command, true);
		return objectives.save(new Objective(
				null,
				user.id(),
				validated.type(),
				validated.targetValue(),
				validated.deadline(),
				validated.status()
		));
	}

	@Override
	@Transactional
	public Objective updateObjective(String userId, String objectiveId, ObjectiveCommand command) {
		User user = requireUser(userId);
		Integer parsedObjectiveId = parsePositiveId(objectiveId, "ID de objetivo inválido");
		Objective existing = objectives.findById(parsedObjectiveId)
				.orElseThrow(() -> new NotFoundException("Objetivo no encontrado"));
		if (!existing.userId().equals(user.id())) {
			throw new ForbiddenException("No tienes permiso para modificar este objetivo");
		}
		ObjectiveCommand validated = validateObjective(command, false);
		String status = validated.status() != null ? validated.status() : existing.status();
		return objectives.save(new Objective(
				existing.id(),
				user.id(),
				validated.type(),
				validated.targetValue(),
				validated.deadline(),
				status
		));
	}

	@Override
	@Transactional
	public void deleteObjective(String userId, String objectiveId) {
		User user = requireUser(userId);
		Integer parsedObjectiveId = parsePositiveId(objectiveId, "ID de objetivo inválido");
		Objective existing = objectives.findById(parsedObjectiveId)
				.orElseThrow(() -> new NotFoundException("Objetivo no encontrado"));
		if (!existing.userId().equals(user.id())) {
			throw new ForbiddenException("No tienes permiso para eliminar este objetivo");
		}
		objectives.deleteById(existing.id());
	}

	private ProfileAggregate buildAggregate(User user) {
		PhysicalProfile profile = physicalProfiles.findByUserId(user.id()).orElse(null);
		List<Objective> userObjectives = objectives.findByUserId(user.id());
		boolean completed = user.birthDate() != null
				&& profile != null
				&& profile.heightCm() != null
				&& profile.weightKg() != null
				&& profile.activityLevel() != null
				&& !userObjectives.isEmpty();
		return new ProfileAggregate(user, profile, userObjectives, completed);
	}

	private User requireUser(String rawUserId) {
		Integer parsedId = parsePositiveId(rawUserId, "ID de usuario inválido");
		return users.findById(parsedId)
				.orElseThrow(() -> new NotFoundException("Usuario no encontrado"));
	}

	private Integer parsePositiveId(String rawId, String message) {
		if (rawId == null || rawId.isBlank()) {
			throw new BadRequestException(message);
		}
		try {
			int value = Integer.parseInt(rawId.trim());
			if (value <= 0) {
				throw new BadRequestException(message);
			}
			return value;
		} catch (NumberFormatException exception) {
			throw new BadRequestException(message);
		}
	}

	private User validateAndMergePersonal(User current, PersonalDataCommand personal, boolean requireBirthDate) {
		String name = current.name();
		if (personal.name() != null) {
			String trimmedName = personal.name().trim();
			if (trimmedName.length() < 2 || trimmedName.length() > 150) {
				throw new BadRequestException("El nombre debe tener entre 2 y 150 caracteres");
			}
			name = trimmedName;
		} else if (name == null || name.isBlank()) {
			throw new BadRequestException("El nombre es obligatorio");
		}

		LocalDate birthDate = personal.birthDate() != null ? personal.birthDate() : current.birthDate();
		if (requireBirthDate && birthDate == null) {
			throw new BadRequestException("La fecha de nacimiento es obligatoria");
		}
		if (birthDate != null) {
			LocalDate today = LocalDate.now();
			if (birthDate.isAfter(today)) {
				throw new BadRequestException("La fecha de nacimiento no puede ser futura");
			}
			int age = Period.between(birthDate, today).getYears();
			if (age < MIN_AGE || age > MAX_AGE) {
				throw new BadRequestException("La edad debe estar entre 13 y 120 años");
			}
		}

		String gender = normalizeOptionalText(personal.gender(), 50, "El género no puede superar 50 caracteres");
		return new User(
				current.id(),
				name,
				current.email(),
				current.passwordHash(),
				current.role(),
				current.active(),
				birthDate,
				gender,
				current.registrationDate()
		);
	}

	private PhysicalProfile validateAndBuildPhysical(
			PhysicalProfile existing,
			Integer userId,
			PhysicalProfileCommand physical
	) {
		if (physical.heightCm() == null || !Double.isFinite(physical.heightCm())
				|| physical.heightCm() < MIN_HEIGHT_CM || physical.heightCm() > MAX_HEIGHT_CM) {
			throw new BadRequestException("Ingresa una estatura válida en centímetros (entre 40 y 280 cm)");
		}
		if (physical.weightKg() == null || !Double.isFinite(physical.weightKg())
				|| physical.weightKg() < MIN_WEIGHT_KG || physical.weightKg() > MAX_WEIGHT_KG) {
			throw new BadRequestException("Ingresa un peso válido en kilogramos (entre 10 y 500 kg)");
		}
		ActivityLevel activityLevel = ActivityLevel.parse(physical.activityLevel());
		if (activityLevel == null) {
			throw new BadRequestException(
					"Nivel de actividad inválido. Valores permitidos: SEDENTARIO, LIGERA, MODERADA, ACTIVA, MUY_ACTIVA"
			);
		}
		String medicalConditions = normalizeOptionalText(
				physical.medicalConditions(),
				2000,
				"Las condiciones médicas no pueden superar 2000 caracteres"
		);

		return new PhysicalProfile(
				existing != null ? existing.id() : null,
				userId,
				roundTwoDecimals(physical.heightCm()),
				roundTwoDecimals(physical.weightKg()),
				activityLevel.name(),
				medicalConditions
		);
	}

	private ObjectiveCommand validateObjective(ObjectiveCommand command, boolean defaultStatus) {
		if (command == null || command.type() == null || command.type().trim().length() < 2
				|| command.type().trim().length() > 100) {
			throw new BadRequestException("El tipo de objetivo debe tener entre 2 y 100 caracteres");
		}
		String normalizedType = command.type().trim();

		Double targetValue = command.targetValue();
		if (targetValue != null) {
			if (!Double.isFinite(targetValue) || targetValue <= 0 || targetValue > MAX_TARGET_VALUE) {
				throw new BadRequestException("El valor meta debe ser mayor que 0 y menor o igual a 10000");
			}
			targetValue = roundTwoDecimals(targetValue);
		}

		LocalDate deadline = command.deadline();
		if (deadline != null && deadline.isBefore(LocalDate.now())) {
			throw new BadRequestException("La fecha límite del objetivo no puede estar en el pasado");
		}

		String status = null;
		if (command.status() != null && !command.status().isBlank()) {
			ObjectiveStatus parsedStatus = ObjectiveStatus.parse(command.status());
			if (parsedStatus == null) {
				throw new BadRequestException(
						"Estado de objetivo inválido. Valores permitidos: ACTIVO, PAUSADO, COMPLETADO, CANCELADO"
				);
			}
			status = parsedStatus.name();
		} else if (defaultStatus) {
			status = ObjectiveStatus.ACTIVO.name();
		}

		return new ObjectiveCommand(normalizedType, targetValue, deadline, status);
	}

	private String normalizeOptionalText(String raw, int maxLength, String errorMessage) {
		if (raw == null) {
			return null;
		}
		String trimmed = raw.trim();
		if (trimmed.isEmpty()) {
			return null;
		}
		if (trimmed.length() > maxLength) {
			throw new BadRequestException(errorMessage);
		}
		return trimmed;
	}

	private double roundTwoDecimals(double value) {
		return Math.round(value * 100.0) / 100.0;
	}
}


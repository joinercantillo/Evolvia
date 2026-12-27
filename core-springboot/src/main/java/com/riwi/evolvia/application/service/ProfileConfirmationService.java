package com.riwi.evolvia.application.service;

import com.riwi.evolvia.application.ports.input.AnthropometryUseCases;
import com.riwi.evolvia.application.ports.input.LimitationUseCases;
import com.riwi.evolvia.application.ports.input.ProfileConfirmationUseCase;
import com.riwi.evolvia.application.ports.input.ProfileUseCases;
import com.riwi.evolvia.application.service.DomainExceptions.BadRequestException;
import com.riwi.evolvia.domain.PhysicalProfile;
import com.riwi.evolvia.domain.User;
import com.riwi.evolvia.domain.UserRole;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProfileConfirmationService implements ProfileConfirmationUseCase {
	private final ProfileUseCases profileUseCases;
	private final AnthropometryUseCases anthropometryUseCases;
	private final LimitationUseCases limitationUseCases;

	public ProfileConfirmationService(
			ProfileUseCases profileUseCases,
			AnthropometryUseCases anthropometryUseCases,
			LimitationUseCases limitationUseCases
	) {
		this.profileUseCases = profileUseCases;
		this.anthropometryUseCases = anthropometryUseCases;
		this.limitationUseCases = limitationUseCases;
	}

	@Override
	@Transactional
	public ConfirmationResult applyConfirmations(ApplyConfirmationsCommand command) {
		if (command == null || command.userId() == null || command.userId().isBlank()) {
			throw new BadRequestException("userId es obligatorio");
		}
		int numericUserId = parseUserId(command.userId());
		List<ProposalItem> proposals = command.proposals() == null ? List.of() : command.proposals();
		if (proposals.isEmpty()) {
			return new ConfirmationResult(
					command.userId(),
					command.conversationId(),
					0,
					List.of(),
					Instant.now()
			);
		}

		Map<String, Map<String, Object>> byEntity = groupByEntity(proposals);
		List<String> appliedEntities = new ArrayList<>();
		int appliedCount = 0;

		ProfileUseCases.ProfileAggregate current = profileUseCases.getProfile(command.userId());
		User currentUser = current.user();
		UserRole actorRole = currentUser.role() == null ? UserRole.ATLETA : currentUser.role();

		if (byEntity.containsKey("USUARIO") || byEntity.containsKey("PERFIL_FISICO")) {
			appliedCount += applyUserAndPhysicalProfile(command.userId(), current, byEntity);
			if (byEntity.containsKey("USUARIO")) {
				appliedEntities.add("USUARIO");
			}
			if (byEntity.containsKey("PERFIL_FISICO")) {
				appliedEntities.add("PERFIL_FISICO");
			}
		}

		if (byEntity.containsKey("OBJETIVO")) {
			appliedCount += applyObjective(command.userId(), byEntity.get("OBJETIVO"));
			appliedEntities.add("OBJETIVO");
		}

		if (byEntity.containsKey("MEDICION_ANTROPOMETRICA")) {
			appliedCount += applyMeasurement(numericUserId, actorRole, byEntity.get("MEDICION_ANTROPOMETRICA"));
			appliedEntities.add("MEDICION_ANTROPOMETRICA");
		}

		if (byEntity.containsKey("LIMITACION")) {
			appliedCount += applyLimitation(numericUserId, actorRole, byEntity.get("LIMITACION"));
			appliedEntities.add("LIMITACION");
		}

		return new ConfirmationResult(
				command.userId(),
				command.conversationId(),
				appliedCount,
				appliedEntities,
				Instant.now()
		);
	}

	private int applyUserAndPhysicalProfile(
			String userId,
			ProfileUseCases.ProfileAggregate current,
			Map<String, Map<String, Object>> byEntity
	) {
		Map<String, Object> userAttrs = byEntity.getOrDefault("USUARIO", Map.of());
		Map<String, Object> physAttrs = byEntity.getOrDefault("PERFIL_FISICO", Map.of());

		User existingUser = current.user();
		ProfileUseCases.PersonalDataCommand personal = userAttrs.isEmpty() ? null : new ProfileUseCases.PersonalDataCommand(
				asStringOrDefault(userAttrs.get("nombre"), existingUser.name()),
				asLocalDateOrDefault(userAttrs.get("fecha_nacimiento"), existingUser.birthDate()),
				asStringOrDefault(userAttrs.get("genero"), existingUser.gender())
		);

		PhysicalProfile existingPhys = current.physicalProfile();
		ProfileUseCases.PhysicalProfileCommand physical = null;
		if (!physAttrs.isEmpty()) {
			Double height = asDoubleOrDefault(physAttrs.get("estatura_cm"),
					existingPhys == null ? null : existingPhys.heightCm());
			Double weight = asDoubleOrDefault(physAttrs.get("peso_kg"),
					existingPhys == null ? null : existingPhys.weightKg());
			String activity = asStringOrDefault(physAttrs.get("nivel_actividad"),
					existingPhys == null ? "MODERADA" : existingPhys.activityLevel());
			String conditions = asStringOrDefault(physAttrs.get("condiciones_medicas"),
					existingPhys == null ? null : existingPhys.medicalConditions());
			if (height != null && weight != null && activity != null && !activity.isBlank()) {
				physical = new ProfileUseCases.PhysicalProfileCommand(height, weight, activity, conditions);
			}
		}

		if (personal != null || physical != null) {
			profileUseCases.updateProfile(userId, new ProfileUseCases.UpdateProfileCommand(personal, physical));
		}
		return userAttrs.size() + physAttrs.size();
	}

	private int applyObjective(String userId, Map<String, Object> attrs) {
		String type = asStringOrDefault(attrs.get("tipo"), null);
		if (type == null || type.isBlank()) {
			throw new BadRequestException("OBJETIVO.tipo es obligatorio para confirmar un objetivo");
		}
		Double targetValue = asDoubleOrDefault(attrs.get("valor_meta"), null);
		LocalDate deadline = asLocalDateOrDefault(attrs.get("fecha_limite"), null);
		profileUseCases.createObjective(
				userId,
				new ProfileUseCases.ObjectiveCommand(type, targetValue, deadline, "ACTIVO")
		);
		return attrs.size();
	}

	private int applyMeasurement(Integer userId, UserRole role, Map<String, Object> attrs) {
		LocalDate date = asLocalDateOrDefault(attrs.get("fecha"), LocalDate.now());
		Double weight = asDoubleOrDefault(attrs.get("peso_kg"), null);
		Double bodyFat = asDoubleOrDefault(attrs.get("porcentaje_grasa"), null);
		Double waist = asDoubleOrDefault(attrs.get("circunferencia_cintura_cm"), null);
		Double hip = asDoubleOrDefault(attrs.get("circunferencia_cadera_cm"), null);
		anthropometryUseCases.createMeasurement(
				new AnthropometryUseCases.ActorContext(userId, role),
				userId,
				new AnthropometryUseCases.CreateMeasurementCommand(date, weight, bodyFat, waist, hip)
		);
		return attrs.size();
	}

	private int applyLimitation(Integer userId, UserRole role, Map<String, Object> attrs) {
		String zone = asStringOrDefault(attrs.get("zona_corporal"), null);
		if (zone == null || zone.isBlank()) {
			throw new BadRequestException("LIMITACION.zona_corporal es obligatoria para confirmar una limitación");
		}
		String severity = asStringOrDefault(attrs.get("severidad"), "MODERADA");
		String description = asStringOrDefault(attrs.get("descripcion"), null);
		limitationUseCases.createLimitation(
				new LimitationUseCases.ActorContext(userId, role),
				userId,
				new LimitationUseCases.CreateLimitationCommand(
						zone,
						description,
						severity.toUpperCase(Locale.ROOT),
						LocalDate.now()
				)
		);
		return attrs.size();
	}

	private Map<String, Map<String, Object>> groupByEntity(List<ProposalItem> proposals) {
		Map<String, Map<String, Object>> grouped = new LinkedHashMap<>();
		for (ProposalItem item : proposals) {
			if (item == null || item.entity() == null || item.attribute() == null) {
				throw new BadRequestException("Cada propuesta debe incluir entity y attribute");
			}
			String entityKey = item.entity().trim().toUpperCase(Locale.ROOT);
			String attrKey = item.attribute().trim().toLowerCase(Locale.ROOT);
			grouped.computeIfAbsent(entityKey, k -> new LinkedHashMap<>()).put(attrKey, item.value());
		}
		return grouped;
	}

	private int parseUserId(String raw) {
		try {
			int id = Integer.parseInt(raw.trim());
			if (id <= 0) {
				throw new BadRequestException("userId inválido");
			}
			return id;
		} catch (NumberFormatException ex) {
			throw new BadRequestException("userId inválido");
		}
	}

	private String asStringOrDefault(Object raw, String fallback) {
		if (raw == null) {
			return fallback;
		}
		String value = String.valueOf(raw).trim();
		return value.isEmpty() ? fallback : value;
	}

	private Double asDoubleOrDefault(Object raw, Double fallback) {
		if (raw == null) {
			return fallback;
		}
		if (raw instanceof Number number) {
			return number.doubleValue();
		}
		try {
			return Double.parseDouble(String.valueOf(raw).trim());
		} catch (NumberFormatException ex) {
			throw new BadRequestException("Valor numérico inválido: " + raw);
		}
	}

	private LocalDate asLocalDateOrDefault(Object raw, LocalDate fallback) {
		if (raw == null) {
			return fallback;
		}
		try {
			return LocalDate.parse(String.valueOf(raw).trim());
		} catch (DateTimeParseException ex) {
			throw new BadRequestException("Fecha inválida (esperado YYYY-MM-DD): " + raw);
		}
	}
}

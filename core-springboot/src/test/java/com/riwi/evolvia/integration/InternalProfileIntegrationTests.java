package com.riwi.evolvia.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class InternalProfileIntegrationTests {

	private static final String API_KEY = "evolvia-test-internal-key";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	private final ObjectMapper objectMapper = new ObjectMapper();

	@AfterEach
	void cleanProfileTestUsers() {
		jdbcTemplate.update("""
				DELETE FROM objetivo
				WHERE usuario_id IN (SELECT id FROM usuario WHERE email LIKE '%@profile.integration.test')
				""");
		jdbcTemplate.update("""
				DELETE FROM perfil_fisico
				WHERE usuario_id IN (SELECT id FROM usuario WHERE email LIKE '%@profile.integration.test')
				""");
		jdbcTemplate.update("""
				DELETE FROM refresh_token
				WHERE usuario_id IN (SELECT id FROM usuario WHERE email LIKE '%@profile.integration.test')
				""");
		jdbcTemplate.update("DELETE FROM usuario WHERE email LIKE '%@profile.integration.test'");
	}

	@Test
	void apiKeyIsRequiredForProfileEndpoints() throws Exception {
		String userId = registerUser("Laura Prueba");

		mockMvc.perform(get("/internal/users/" + userId + "/profile"))
				.andExpect(status().isUnauthorized());

		mockMvc.perform(get("/internal/users/" + userId + "/profile")
						.header("X-Internal-API-Key", "wrong-key"))
				.andExpect(status().isUnauthorized());

		MvcResult ok = mockMvc.perform(get("/internal/users/" + userId + "/profile")
						.header("X-Internal-API-Key", API_KEY))
				.andExpect(status().isOk())
				.andReturn();

		JsonNode body = readJson(ok);
		assertThat(body.get("onboardingCompleted").asBoolean()).isFalse();
		assertThat(body.get("physicalProfile").isNull()).isTrue();
		assertThat(body.get("objectives").size()).isZero();
	}

	@Test
	void onboardingPersistsUsuarioPerfilFisicoAndObjetivoSeparately() throws Exception {
		String userId = registerUser("Laura Gómez");
		LocalDate deadline = LocalDate.now().plusMonths(3);

		String onboardingPayload = """
				{
				  "personal": {
				    "name": "Laura Gómez",
				    "birthDate": "1998-05-10",
				    "gender": "Femenino"
				  },
				  "physical": {
				    "heightCm": 165.5,
				    "weightKg": 68.2,
				    "activityLevel": "MODERADA",
				    "medicalConditions": "Molestia ocasional en rodilla derecha"
				  },
				  "objective": {
				    "type": "GANAR_MASA",
				    "targetValue": 72.0,
				    "deadline": "%s"
				  },
				  "consentAccepted": true
				}
				""".formatted(deadline);

		MvcResult result = mockMvc.perform(put("/internal/users/" + userId + "/onboarding")
						.header("X-Internal-API-Key", API_KEY)
						.contentType(MediaType.APPLICATION_JSON)
						.content(onboardingPayload))
				.andExpect(status().isOk())
				.andReturn();

		JsonNode json = readJson(result);
		assertThat(json.get("onboardingCompleted").asBoolean()).isTrue();
		assertThat(json.get("user").get("gender").asString()).isEqualTo("Femenino");
		assertThat(json.get("physicalProfile").get("heightCm").asDouble()).isEqualTo(165.5);
		assertThat(json.get("physicalProfile").get("weightKg").asDouble()).isEqualTo(68.2);
		assertThat(json.get("physicalProfile").get("activityLevel").asString()).isEqualTo("MODERADA");
		assertThat(json.get("objectives").size()).isEqualTo(1);
		assertThat(json.get("objectives").get(0).get("status").asString()).isEqualTo("ACTIVO");

		Map<String, Object> userRow = jdbcTemplate.queryForMap(
				"SELECT nombre, fecha_nacimiento, genero FROM usuario WHERE id = ?",
				Integer.valueOf(userId)
		);
		assertThat(userRow.get("nombre")).isEqualTo("Laura Gómez");
		assertThat(userRow.get("genero")).isEqualTo("Femenino");
		assertThat(userRow.get("fecha_nacimiento").toString()).isEqualTo("1998-05-10");

		Map<String, Object> physicalRow = jdbcTemplate.queryForMap(
				"SELECT estatura_cm, peso_kg, nivel_actividad, condiciones_medicas FROM perfil_fisico WHERE usuario_id = ?",
				Integer.valueOf(userId)
		);
		assertThat(((Number) physicalRow.get("estatura_cm")).doubleValue()).isEqualTo(165.5);
		assertThat(((Number) physicalRow.get("peso_kg")).doubleValue()).isEqualTo(68.2);
		assertThat(physicalRow.get("nivel_actividad")).isEqualTo("MODERADA");
		assertThat(physicalRow.get("condiciones_medicas")).isEqualTo("Molestia ocasional en rodilla derecha");

		Integer objectiveCount = jdbcTemplate.queryForObject(
				"SELECT COUNT(*) FROM objetivo WHERE usuario_id = ? AND tipo = 'GANAR_MASA' AND estado = 'ACTIVO'",
				Integer.class,
				Integer.valueOf(userId)
		);
		assertThat(objectiveCount).isEqualTo(1);
	}

	@Test
	void onboardingRequiresConsentAndValidatesRangesAtomically() throws Exception {
		String userId = registerUser("Carlos Validación");

		String noConsent = """
				{
				  "personal": { "name": "Carlos Validación", "birthDate": "1995-01-15" },
				  "physical": { "heightCm": 175.0, "weightKg": 78.0, "activityLevel": "ACTIVA" },
				  "objective": { "type": "PERDER_GRASA", "targetValue": 72.0 },
				  "consentAccepted": false
				}
				""";
		mockMvc.perform(put("/internal/users/" + userId + "/onboarding")
						.header("X-Internal-API-Key", API_KEY)
						.contentType(MediaType.APPLICATION_JSON)
						.content(noConsent))
				.andExpect(status().isBadRequest());

		String pastDeadline = """
				{
				  "personal": { "name": "Carlos Modificado", "birthDate": "1995-01-15", "gender": "Masculino" },
				  "physical": { "heightCm": 175.0, "weightKg": 78.0, "activityLevel": "ACTIVA" },
				  "objective": { "type": "PERDER_GRASA", "targetValue": 72.0, "deadline": "2020-01-01" },
				  "consentAccepted": true
				}
				""";
		mockMvc.perform(put("/internal/users/" + userId + "/onboarding")
						.header("X-Internal-API-Key", API_KEY)
						.contentType(MediaType.APPLICATION_JSON)
						.content(pastDeadline))
				.andExpect(status().isBadRequest());

		Integer physicalCount = jdbcTemplate.queryForObject(
				"SELECT COUNT(*) FROM perfil_fisico WHERE usuario_id = ?",
				Integer.class,
				Integer.valueOf(userId)
		);
		assertThat(physicalCount).isZero();

		String invalidHeight = """
				{
				  "personal": { "name": "Carlos Validación", "birthDate": "1995-01-15" },
				  "physical": { "heightCm": 20.0, "weightKg": 78.0, "activityLevel": "ACTIVA" },
				  "objective": { "type": "PERDER_GRASA" },
				  "consentAccepted": true
				}
				""";
		mockMvc.perform(put("/internal/users/" + userId + "/onboarding")
						.header("X-Internal-API-Key", API_KEY)
						.contentType(MediaType.APPLICATION_JSON)
						.content(invalidHeight))
				.andExpect(status().isBadRequest());
	}

	@Test
	void profileCanBeEditedAndObjectiveOwnershipIsEnforced() throws Exception {
		String ownerId = registerUser("Atleta Uno");
		String otherUserId = registerUser("Atleta Dos");

		String patchPayload = """
				{
				  "personal": { "name": "Atleta Uno Editado", "birthDate": "1996-03-20", "gender": "No binario" },
				  "physical": { "heightCm": 170.0, "weightKg": 64.5, "activityLevel": "MUY_ACTIVA", "medicalConditions": null }
				}
				""";
		MvcResult patchResult = mockMvc.perform(patch("/internal/users/" + ownerId + "/profile")
						.header("X-Internal-API-Key", API_KEY)
						.contentType(MediaType.APPLICATION_JSON)
						.content(patchPayload))
				.andExpect(status().isOk())
				.andReturn();
		assertThat(readJson(patchResult).get("user").get("name").asString()).isEqualTo("Atleta Uno Editado");

		MvcResult createObjResult = mockMvc.perform(post("/internal/users/" + ownerId + "/objectives")
						.header("X-Internal-API-Key", API_KEY)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{
								  "type": "Correr media maratón",
								  "targetValue": 21.1,
								  "deadline": "%s"
								}
								""".formatted(LocalDate.now().plusMonths(4))))
				.andExpect(status().isCreated())
				.andReturn();
		String objectiveId = readJson(createObjResult).get("id").asString();

		// Otro usuario no puede editar ni eliminar el objetivo de ownerId
		mockMvc.perform(put("/internal/users/" + otherUserId + "/objectives/" + objectiveId)
						.header("X-Internal-API-Key", API_KEY)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{
								  "type": "Objetivo ajeno",
								  "status": "PAUSADO"
								}
								"""))
				.andExpect(status().isForbidden());

		mockMvc.perform(delete("/internal/users/" + otherUserId + "/objectives/" + objectiveId)
						.header("X-Internal-API-Key", API_KEY))
				.andExpect(status().isForbidden());

		// El propietario sí puede actualizar y eliminar
		MvcResult updateRes = mockMvc.perform(put("/internal/users/" + ownerId + "/objectives/" + objectiveId)
						.header("X-Internal-API-Key", API_KEY)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{
								  "type": "MEJORAR_RESISTENCIA",
								  "targetValue": 21.1,
								  "status": "COMPLETADO"
								}
								"""))
				.andExpect(status().isOk())
				.andReturn();
		assertThat(readJson(updateRes).get("status").asString()).isEqualTo("COMPLETADO");

		mockMvc.perform(delete("/internal/users/" + ownerId + "/objectives/" + objectiveId)
						.header("X-Internal-API-Key", API_KEY))
				.andExpect(status().isNoContent());

		mockMvc.perform(delete("/internal/users/" + ownerId + "/objectives/" + objectiveId)
						.header("X-Internal-API-Key", API_KEY))
				.andExpect(status().isNotFound());
	}

	private String registerUser(String name) throws Exception {
		String email = "u-" + UUID.randomUUID() + "@profile.integration.test";
		String body = """
				{
				  "name": "%s",
				  "email": "%s",
				  "password": "Password123!",
				  "birthDate": "1998-05-10"
				}
				""".formatted(name, email);
		MvcResult res = mockMvc.perform(post("/internal/auth/register")
						.header("X-Internal-API-Key", API_KEY)
						.contentType(MediaType.APPLICATION_JSON)
						.content(body))
				.andExpect(status().isCreated())
				.andReturn();
		return readJson(res).get("id").asString();
	}

	private JsonNode readJson(MvcResult result) throws Exception {
		return objectMapper.readTree(result.getResponse().getContentAsString());
	}
}


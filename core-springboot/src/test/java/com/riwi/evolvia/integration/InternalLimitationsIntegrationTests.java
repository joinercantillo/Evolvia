package com.riwi.evolvia.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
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
class InternalLimitationsIntegrationTests {
	private static final String API_KEY = "evolvia-test-internal-key";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	private final ObjectMapper objectMapper = new ObjectMapper();

	@AfterEach
	void cleanUp() {
		jdbcTemplate.update("""
				DELETE FROM auditoria_limitacion
				WHERE usuario_objetivo_id IN (SELECT id FROM usuario WHERE email LIKE '%@lim-integration.test')
				   OR usuario_actor_id IN (SELECT id FROM usuario WHERE email LIKE '%@lim-integration.test')
				""");
		jdbcTemplate.update("""
				DELETE FROM recomendacion_ia
				WHERE usuario_id IN (SELECT id FROM usuario WHERE email LIKE '%@lim-integration.test')
				""");
		jdbcTemplate.update("""
				DELETE FROM contraindicacion
				WHERE limitacion_id IN (
					SELECT id FROM limitacion
					WHERE usuario_id IN (SELECT id FROM usuario WHERE email LIKE '%@lim-integration.test')
				)
				""");
		jdbcTemplate.update("""
				DELETE FROM limitacion
				WHERE usuario_id IN (SELECT id FROM usuario WHERE email LIKE '%@lim-integration.test')
				""");
		jdbcTemplate.update("DELETE FROM usuario WHERE email LIKE '%@lim-integration.test'");
	}

	@Test
	void requiresInternalApiKeyAndActorHeaders() throws Exception {
		mockMvc.perform(get("/internal/users/1/limitations"))
				.andExpect(status().isUnauthorized());
		mockMvc.perform(get("/internal/users/1/safe-exercises").header("X-Internal-API-Key", "wrong"))
				.andExpect(status().isUnauthorized());
		mockMvc.perform(get("/internal/users/1/limitations").header("X-Internal-API-Key", API_KEY))
				.andExpect(status().isBadRequest());
		mockMvc.perform(get("/internal/users/1/limitations")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", "abc")
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isBadRequest());
		mockMvc.perform(get("/internal/users/1/limitations")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", "1")
						.header("X-Actor-Role", "INVALID_ROLE"))
				.andExpect(status().isBadRequest());
	}

	@ExtendWith(OutputCaptureExtension.class)
	@Test
	void athleteCrudOwnershipEvaluationInvalidationAndAuditWithoutPii(CapturedOutput output) throws Exception {
		Integer athleteA = insertUser("ATLETA");
		Integer athleteB = insertUser("ATLETA");
		Integer coach = insertUser("ENTRENADOR");
		String sensitiveNote = "NotaClinicaPrivada-" + UUID.randomUUID();

		// 1. Atleta A crea limitación LEVE en rodilla
		MvcResult createdRes = mockMvc.perform(post("/internal/users/" + athleteA + "/limitations")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteA.toString())
						.header("X-Actor-Role", "ATLETA")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"bodyZone\":\"rodilla izquierda\",\"description\":\"" + sensitiveNote
								+ "\",\"severity\":\"LEVE\",\"reportDate\":\"2026-02-01\"}"))
				.andExpect(status().isCreated())
				.andReturn();

		JsonNode created = read(createdRes);
		int limitationId = created.get("id").asInt();
		assertThat(created.get("status").asString()).isEqualTo("ACTIVA");
		assertThat(created.get("disclaimer").asString()).contains("no constituye diagnóstico");

		// 2. Propiedad: Atleta B no puede leer ni modificar limitaciones ni allowlist de Atleta A
		mockMvc.perform(get("/internal/users/" + athleteA + "/limitations")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteB.toString())
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isForbidden());

		mockMvc.perform(get("/internal/users/" + athleteA + "/safe-exercises")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteB.toString())
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isForbidden());

		mockMvc.perform(patch("/internal/users/" + athleteA + "/limitations/" + limitationId)
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteB.toString())
						.header("X-Actor-Role", "ATLETA")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"severity\":\"MODERADA\"}"))
				.andExpect(status().isForbidden());

		// Verificar que los intentos denegados quedaron auditados
		Integer deniedCount = jdbcTemplate.queryForObject(
				"SELECT COUNT(*) FROM auditoria_limitacion WHERE usuario_actor_id = ? AND accion LIKE 'DENIED_%'",
				Integer.class,
				athleteB
		);
		assertThat(deniedCount).isEqualTo(3);

		// 3. Insertar recomendacion_ia APROBADA sobre ejercicio 1 (Puente de glúteo, seguro con rodilla LEVE)
		jdbcTemplate.update("""
				INSERT INTO recomendacion_ia (usuario_id, limitacion_id, ejercicio_id, accion_sugerida, confianza, estado_validacion)
				VALUES (?, ?, 1, 'Mantener puente de glúteo', 0.90, 'APROBADA')
				""", athleteA, limitationId);

		// Evaluar allowlist con rodilla LEVE: ejercicio 1 y 3 permitidos, ejercicio 2 (Sentadilla con salto AVANZADO) bloqueado
		MvcResult evalMild = mockMvc.perform(get("/internal/users/" + athleteA + "/safe-exercises")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteA.toString())
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isOk())
				.andReturn();
		JsonNode evalMildJson = read(evalMild);
		assertThat(evalMildJson.get("rulesVersion").asString()).isEqualTo("1.0.0");
		List<Integer> allowedIds = extractExerciseIds(evalMildJson.get("allowedExercises"));
		List<Integer> blockedIds = extractExerciseIds(evalMildJson.get("blockedExercises"));
		assertThat(allowedIds).contains(1, 3);
		assertThat(blockedIds).contains(2);

		// 4. Atleta A actualiza severidad a SEVERA -> ejercicio 1 (glúteos) deja de ser seguro y se invalida recomendacion_ia
		MvcResult updatedRes = mockMvc.perform(patch("/internal/users/" + athleteA + "/limitations/" + limitationId)
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteA.toString())
						.header("X-Actor-Role", "ATLETA")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"severity\":\"SEVERA\"}"))
				.andExpect(status().isOk())
				.andReturn();
		JsonNode updatedJson = read(updatedRes);
		assertThat(updatedJson.get("severity").asString()).isEqualTo("SEVERA");
		assertThat(updatedJson.get("invalidatedRecommendations").asInt()).isEqualTo(1);

		String recStatus = jdbcTemplate.queryForObject(
				"SELECT estado_validacion FROM recomendacion_ia WHERE usuario_id = ? AND ejercicio_id = 1",
				String.class,
				athleteA
		);
		assertThat(recStatus).isEqualTo("INVALIDADA");

		// 5. Atleta A resuelve la limitación -> vuelve a quedar todo permitido
		mockMvc.perform(patch("/internal/users/" + athleteA + "/limitations/" + limitationId)
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteA.toString())
						.header("X-Actor-Role", "ATLETA")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"status\":\"RESUELTA\"}"))
				.andExpect(status().isOk());

		MvcResult listResolved = mockMvc.perform(get("/internal/users/" + athleteA + "/limitations?status=RESUELTA")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteA.toString())
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isOk())
				.andReturn();
		assertThat(read(listResolved).get("items")).hasSize(1);

		// 6. Contraindicaciones: atleta no puede (403); entrenador sí (201) y duplicado da 409
		mockMvc.perform(post("/internal/contraindications")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteA.toString())
						.header("X-Actor-Role", "ATLETA")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"exerciseId\":3,\"limitationId\":" + limitationId + ",\"reason\":\"Prueba\"}"))
				.andExpect(status().isForbidden());

		mockMvc.perform(post("/internal/contraindications")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", coach.toString())
						.header("X-Actor-Role", "ENTRENADOR")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"exerciseId\":3,\"limitationId\":" + limitationId + ",\"reason\":\"Contraindicación de prueba\"}"))
				.andExpect(status().isCreated());

		mockMvc.perform(post("/internal/contraindications")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", coach.toString())
						.header("X-Actor-Role", "ENTRENADOR")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"exerciseId\":3,\"limitationId\":" + limitationId + ",\"reason\":\"Duplicada\"}"))
				.andExpect(status().isConflict());

		MvcResult listContra = mockMvc.perform(get("/internal/contraindications?limitationId=" + limitationId)
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", coach.toString())
						.header("X-Actor-Role", "ENTRENADOR"))
				.andExpect(status().isOk())
				.andReturn();
		assertThat(read(listContra).get("items")).hasSize(1);

		// 7. Logs de auditoría no filtran descripción clínica sensible
		String logs = output.getOut() + output.getErr();
		assertThat(logs).doesNotContain(sensitiveNote);
	}

	private Integer insertUser(String role) {
		String email = "lim-" + UUID.randomUUID() + "@lim-integration.test";
		return jdbcTemplate.queryForObject("""
				INSERT INTO usuario (nombre, email, password_hash, rol, activo, fecha_registro)
				VALUES ('Usuario Test', ?, '$2a$12$R96.u3NnwORzAnsqvuKnBeuxX15OZZzOdo.UP3r.52lW8dgveyTmC', ?, TRUE, ?)
				RETURNING id
				""", Integer.class, email, role, LocalDate.now());
	}

	private JsonNode read(MvcResult result) throws Exception {
		return objectMapper.readTree(result.getResponse().getContentAsByteArray());
	}

	private List<Integer> extractExerciseIds(JsonNode exercisesNode) {
		List<Integer> ids = new ArrayList<>();
		for (JsonNode item : exercisesNode) {
			ids.add(item.get("exerciseId").asInt());
		}
		return ids;
	}
}

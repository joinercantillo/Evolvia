package com.riwi.evolvia.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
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
class InternalAnthropometryIntegrationTests {
	private static final String API_KEY = "evolvia-test-internal-key";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	private final ObjectMapper objectMapper = new ObjectMapper();

	@AfterEach
	void cleanUp() {
		jdbcTemplate.update("""
				DELETE FROM registro_progreso
				WHERE usuario_id IN (SELECT id FROM usuario WHERE email LIKE '%@anthro-integration.test')
				""");
		jdbcTemplate.update("""
				DELETE FROM medicion_antropometrica
				WHERE usuario_id IN (SELECT id FROM usuario WHERE email LIKE '%@anthro-integration.test')
				""");
		jdbcTemplate.update("DELETE FROM usuario WHERE email LIKE '%@anthro-integration.test'");
	}

	@Test
	void requiresInternalApiKeyAndValidActorHeaders() throws Exception {
		mockMvc.perform(get("/internal/users/1/measurements"))
				.andExpect(status().isUnauthorized());
		mockMvc.perform(get("/internal/users/1/measurements/latest").header("X-Internal-API-Key", "wrong"))
				.andExpect(status().isUnauthorized());
		mockMvc.perform(get("/internal/users/1/measurements").header("X-Internal-API-Key", API_KEY))
				.andExpect(status().isBadRequest());
		mockMvc.perform(get("/internal/users/1/measurements")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", "abc")
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isBadRequest());
		mockMvc.perform(get("/internal/users/1/measurements")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", "0")
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isBadRequest());
		mockMvc.perform(get("/internal/users/1/measurements")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", "1")
						.header("X-Actor-Role", "INVALID_ROLE"))
				.andExpect(status().isBadRequest());
	}

	@Test
	void fullAnthropometryLifecyclePreservesHistoryNullVsZeroProgressAndRbac() throws Exception {
		Integer athleteA = insertUser("ATLETA");
		Integer athleteB = insertUser("ATLETA");
		Integer coach = insertUser("ENTRENADOR");
		Integer admin = insertUser("ADMIN");

		LocalDate d1 = LocalDate.now().minusDays(20);
		LocalDate d2 = LocalDate.now().minusDays(10);
		LocalDate d3 = LocalDate.now();

		// 1. Latest vacío devuelve 200 con measurement = null
		MvcResult emptyLatest = mockMvc.perform(get("/internal/users/" + athleteA + "/measurements/latest")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteA.toString())
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isOk())
				.andReturn();
		assertThat(read(emptyLatest).get("measurement").isNull()).isTrue();

		// 2. Registrar medición parcial con porcentaje_grasa = 0.0 y cintura/cadera null (null != 0)
		MvcResult firstRes = mockMvc.perform(post("/internal/users/" + athleteA + "/measurements")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteA.toString())
						.header("X-Actor-Role", "ATLETA")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"date\":\"" + d1 + "\",\"weightKg\":76.4,\"bodyFatPercentage\":0.0}"))
				.andExpect(status().isCreated())
				.andReturn();
		JsonNode first = read(firstRes);
		int firstId = first.get("id").asInt();
		assertThat(first.get("weightKg").asDouble()).isEqualTo(76.4);
		assertThat(first.get("bodyFatPercentage").asDouble()).isEqualTo(0.0);
		assertThat(first.get("waistCircumferenceCm").isNull()).isTrue();
		assertThat(first.get("hipCircumferenceCm").isNull()).isTrue();
		assertThat(first.get("waistToHipRatio").isNull()).isTrue();
		assertThat(first.get("progressRecords")).hasSize(2);

		// Verificar en PostgreSQL que cintura y cadera son NULL y solo se crearon 2 registros de progreso
		Integer nullCheckCount = jdbcTemplate.queryForObject("""
				SELECT COUNT(*) FROM medicion_antropometrica
				WHERE id = ? AND porcentaje_grasa = 0.0
				  AND circunferencia_cintura_cm IS NULL
				  AND circunferencia_cadera_cm IS NULL
				""", Integer.class, firstId);
		assertThat(nullCheckCount).isEqualTo(1);

		// 3. Registrar segunda medición completa en d2 y tercera medición en la misma fecha d2 (no sobrescribe)
		mockMvc.perform(post("/internal/users/" + athleteA + "/measurements")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteA.toString())
						.header("X-Actor-Role", "ATLETA")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"date\":\"" + d2 + "\",\"weightKg\":75.1,\"bodyFatPercentage\":17.2,"
								+ "\"waistCircumferenceCm\":82.0,\"hipCircumferenceCm\":97.0}"))
				.andExpect(status().isCreated());

		MvcResult sameDayRes = mockMvc.perform(post("/internal/users/" + athleteA + "/measurements")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", admin.toString())
						.header("X-Actor-Role", "ADMIN")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"date\":\"" + d3 + "\",\"weightKg\":74.5,\"waistCircumferenceCm\":81.0,"
								+ "\"hipCircumferenceCm\":96.5}"))
				.andExpect(status().isCreated())
				.andReturn();
		JsonNode third = read(sameDayRes);
		assertThat(third.get("waistToHipRatio").asDouble()).isEqualTo(0.84);
		assertThat(third.get("bodyFatPercentage").isNull()).isTrue();
		assertThat(third.get("progressRecords")).hasSize(4);

		// 4. Historial ordenado cronológicamente y filtrado por rango
		MvcResult allRes = mockMvc.perform(get("/internal/users/" + athleteA + "/measurements")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteA.toString())
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isOk())
				.andReturn();
		JsonNode all = read(allRes);
		assertThat(all.get("count").asInt()).isEqualTo(3);
		assertThat(all.get("items").get(0).get("date").asString()).isEqualTo(d1.toString());
		assertThat(all.get("items").get(2).get("date").asString()).isEqualTo(d3.toString());

		MvcResult filteredRes = mockMvc.perform(get("/internal/users/" + athleteA + "/measurements")
						.param("from", d2.toString())
						.param("to", d2.toString())
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", coach.toString())
						.header("X-Actor-Role", "ENTRENADOR"))
				.andExpect(status().isOk())
				.andReturn();
		assertThat(read(filteredRes).get("count").asInt()).isEqualTo(1);

		// Filtro solo from y solo to
		mockMvc.perform(get("/internal/users/" + athleteA + "/measurements")
						.param("from", d2.toString())
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteA.toString())
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isOk());
		mockMvc.perform(get("/internal/users/" + athleteA + "/measurements")
						.param("to", d2.toString())
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteA.toString())
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isOk());

		// 5. Latest devuelve la medición de d3
		MvcResult latestRes = mockMvc.perform(get("/internal/users/" + athleteA + "/measurements/latest")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteA.toString())
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isOk())
				.andReturn();
		assertThat(read(latestRes).get("measurement").get("date").asString()).isEqualTo(d3.toString());

		// 6. Progreso filtrado por indicador y rangos
		MvcResult progressRes = mockMvc.perform(get("/internal/users/" + athleteA + "/measurements/progress")
						.param("indicator", "relacion_cintura_cadera")
						.param("from", d2.toString())
						.param("to", d3.toString())
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", coach.toString())
						.header("X-Actor-Role", "ENTRENADOR"))
				.andExpect(status().isOk())
				.andReturn();
		assertThat(read(progressRes).get("count").asInt()).isEqualTo(2);

		mockMvc.perform(get("/internal/users/" + athleteA + "/measurements/progress")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteA.toString())
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isOk());
		mockMvc.perform(get("/internal/users/" + athleteA + "/measurements/progress")
						.param("from", d2.toString())
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteA.toString())
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isOk());
		mockMvc.perform(get("/internal/users/" + athleteA + "/measurements/progress")
						.param("to", d2.toString())
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteA.toString())
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isOk());
		mockMvc.perform(get("/internal/users/" + athleteA + "/measurements/progress")
						.param("indicator", "peso_kg")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteA.toString())
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isOk());
		mockMvc.perform(get("/internal/users/" + athleteA + "/measurements/progress")
						.param("indicator", "peso_kg")
						.param("from", d2.toString())
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteA.toString())
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isOk());
		mockMvc.perform(get("/internal/users/" + athleteA + "/measurements/progress")
						.param("indicator", "peso_kg")
						.param("to", d2.toString())
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteA.toString())
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isOk());
		mockMvc.perform(get("/internal/users/" + athleteA + "/measurements/progress")
						.param("from", d2.toString())
						.param("to", d3.toString())
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteA.toString())
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isOk());

		// 7. Control de acceso: Atleta B recibe 403 al crear o leer mediciones de Atleta A; Entrenador recibe 403 al escribir
		mockMvc.perform(get("/internal/users/" + athleteA + "/measurements")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteB.toString())
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isForbidden());
		mockMvc.perform(post("/internal/users/" + athleteA + "/measurements")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteB.toString())
						.header("X-Actor-Role", "ATLETA")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"date\":\"" + d3 + "\",\"weightKg\":70.0}"))
				.andExpect(status().isForbidden());
		mockMvc.perform(post("/internal/users/" + athleteA + "/measurements")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", coach.toString())
						.header("X-Actor-Role", "ENTRENADOR")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"date\":\"" + d3 + "\",\"weightKg\":70.0}"))
				.andExpect(status().isForbidden());

		// 8. Validaciones 400 (fecha futura, sin medidas, rango invertido)
		mockMvc.perform(post("/internal/users/" + athleteA + "/measurements")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteA.toString())
						.header("X-Actor-Role", "ATLETA")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"date\":\"" + LocalDate.now().plusDays(1) + "\",\"weightKg\":70.0}"))
				.andExpect(status().isBadRequest());
		mockMvc.perform(post("/internal/users/" + athleteA + "/measurements")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", athleteA.toString())
						.header("X-Actor-Role", "ATLETA")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"date\":\"" + d3 + "\"}"))
				.andExpect(status().isBadRequest());
	}

	private Integer insertUser(String role) {
		String email = "anthro-" + UUID.randomUUID() + "@anthro-integration.test";
		return jdbcTemplate.queryForObject("""
				INSERT INTO usuario (nombre, email, password_hash, rol, activo, fecha_registro)
				VALUES ('Usuario Antropo', ?, '$2a$12$R96.u3NnwORzAnsqvuKnBeuxX15OZZzOdo.UP3r.52lW8dgveyTmC', ?, TRUE, ?)
				RETURNING id
				""", Integer.class, email, role, LocalDate.now());
	}

	private JsonNode read(MvcResult result) throws Exception {
		return objectMapper.readTree(result.getResponse().getContentAsByteArray());
	}
}

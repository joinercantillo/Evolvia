package com.riwi.evolvia.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class InternalExerciseCatalogIntegrationTests {
	private static final String API_KEY = "evolvia-test-internal-key";

	@Autowired
	private MockMvc mockMvc;

	private final ObjectMapper objectMapper = new ObjectMapper();

	@Test
	void requiresInternalApiKeyAndValidActorHeaders() throws Exception {
		mockMvc.perform(get("/internal/users/1/exercises"))
				.andExpect(status().isUnauthorized());
		mockMvc.perform(get("/internal/users/1/exercises").header("X-Internal-API-Key", API_KEY))
				.andExpect(status().isBadRequest());
		mockMvc.perform(get("/internal/users/1/exercises")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", "0")
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isBadRequest());
		mockMvc.perform(get("/internal/users/1/exercises")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", "2")
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isForbidden());
		mockMvc.perform(get("/internal/users/1/exercises")
						.param("page", "no-es-numero")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", "1")
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isBadRequest());
		mockMvc.perform(get("/internal/users/1/exercises/no-es-numero")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", "1")
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isBadRequest());
		mockMvc.perform(get("/internal/users/1/exercises")
						.param("q", "<script>alert(1)</script>")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", "1")
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isBadRequest());
	}

	@Test
	void returnsPaginatedCatalogWithContraindicationsFiltersAndMediaMetadata() throws Exception {
		MvcResult res = mockMvc.perform(get("/internal/users/1/exercises")
						.param("page", "0")
						.param("size", "6")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", "1")
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isOk())
				.andReturn();

		JsonNode json = objectMapper.readTree(res.getResponse().getContentAsByteArray());
		assertThat(json.get("rulesVersion").asString()).isEqualTo("1.0.0");
		assertThat(json.get("disclaimer").asString()).contains("no constituye diagnóstico");
		assertThat(json.get("totalElements").asInt()).isGreaterThanOrEqualTo(12);
		assertThat(json.get("items")).hasSize(6);
		assertThat(json.get("facets").get("environments")).hasSize(3);

		// Filtrar piernas mantiene bloqueado Sentadilla con salto (id=2) y Sentadilla profunda (id=9)
		MvcResult legsRes = mockMvc.perform(get("/internal/users/1/exercises")
						.param("muscleGroup", "piernas")
						.param("size", "20")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", "1")
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isOk())
				.andReturn();

		JsonNode legsJson = objectMapper.readTree(legsRes.getResponse().getContentAsByteArray());
		JsonNode jumpSquat = findById(legsJson.get("items"), 2);
		assertThat(jumpSquat).isNotNull();
		assertThat(jumpSquat.get("eligibilityStatus").asString()).isEqualTo("BLOQUEADO");
		assertThat(jumpSquat.get("allowed").asBoolean()).isFalse();
		assertThat(jumpSquat.get("blockReasons")).isNotEmpty();
		assertThat(jumpSquat.get("media").get("license").asString()).isEqualTo("CC BY 4.0");
		assertThat(jumpSquat.get("media").get("altText").asString()).isNotBlank();
	}

	@Test
	void returnsExerciseDetailWithSafeAlternativesAcrossEnvironmentsAndFallbackExercise() throws Exception {
		MvcResult detailRes = mockMvc.perform(get("/internal/users/1/exercises/2")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", "1")
						.header("X-Actor-Role", "ATLETA"))
				.andExpect(status().isOk())
				.andReturn();

		JsonNode detail = objectMapper.readTree(detailRes.getResponse().getContentAsByteArray());
		assertThat(detail.get("exercise").get("id").asInt()).isEqualTo(2);
		assertThat(detail.get("exercise").get("allowed").asBoolean()).isFalse();
		assertThat(detail.get("alternativesByEnvironment")).hasSize(3);

		// Ninguna alternativa propuesta puede ser un ejercicio bloqueado (id=2 o id=9)
		for (JsonNode envGroup : detail.get("alternativesByEnvironment")) {
			for (JsonNode alt : envGroup.get("alternatives")) {
				assertThat(alt.get("id").asInt()).isNotIn(2, 9);
			}
		}

		// Ejercicio 12 demuestra fallback textual sin URL de imagen
		MvcResult fallbackRes = mockMvc.perform(get("/internal/users/1/exercises/12")
						.header("X-Internal-API-Key", API_KEY)
						.header("X-Actor-User-Id", "2")
						.header("X-Actor-Role", "ENTRENADOR"))
				.andExpect(status().isOk())
				.andReturn();

		JsonNode fallback = objectMapper.readTree(fallbackRes.getResponse().getContentAsByteArray());
		assertThat(fallback.get("exercise").get("media").get("url").isNull()).isTrue();
		assertThat(fallback.get("exercise").get("media").get("altText").asString()).isNotBlank();
		assertThat(fallback.get("exercise").get("media").get("source").asString()).isNotBlank();
		assertThat(fallback.get("exercise").get("media").get("license").asString()).isEqualTo("CC BY 4.0");
	}

	private JsonNode findById(JsonNode items, int id) {
		for (JsonNode item : items) {
			if (item.get("id").asInt() == id) {
				return item;
			}
		}
		return null;
	}
}

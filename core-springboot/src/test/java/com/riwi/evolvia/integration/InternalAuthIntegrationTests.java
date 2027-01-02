package com.riwi.evolvia.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.sql.Timestamp;
import java.util.HexFormat;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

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
class InternalAuthIntegrationTests {

	private static final String API_KEY = "evolvia-test-internal-key";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	private final ObjectMapper objectMapper = new ObjectMapper();

	@AfterEach
	void cleanIntegrationUsers() {
		jdbcTemplate.update("""
				DELETE FROM refresh_token
				WHERE usuario_id IN (SELECT id FROM usuario WHERE email LIKE '%@integration.test')
				""");
		jdbcTemplate.update("DELETE FROM usuario WHERE email LIKE '%@integration.test'");
	}

	@Test
	void apiKeyIsRequiredForEveryAuthEndpointAndValidKeyIsAccepted() throws Exception {
		String[] endpoints = {"/register", "/login", "/refresh", "/logout"};
		Map<String, String> bodies = Map.of(
				"/register", registerJson(uniqueEmail(), "Password123!", null),
				"/login", "{\"email\":\"nobody@integration.test\",\"password\":\"Password123!\"}",
				"/refresh", "{\"refreshToken\":\"invalid\"}",
				"/logout", "{\"userId\":\"1\",\"refreshToken\":\"invalid\"}"
		);

		for (String endpoint : endpoints) {
			mockMvc.perform(post("/internal/auth" + endpoint).contentType(MediaType.APPLICATION_JSON)
					.content(bodies.get(endpoint))).andExpect(status().isUnauthorized());
			mockMvc.perform(post("/internal/auth" + endpoint).header("X-Internal-API-Key", "wrong")
					.contentType(MediaType.APPLICATION_JSON).content(bodies.get(endpoint)))
					.andExpect(status().isUnauthorized());
			mockMvc.perform(post("/internal/auth" + endpoint).header("X-Internal-API-Key", " ")
					.contentType(MediaType.APPLICATION_JSON).content(bodies.get(endpoint)))
					.andExpect(status().isUnauthorized());
		}

		String registerEmail = uniqueEmail();
		mockMvc.perform(post("/internal/auth/register").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON).content(registerJson(registerEmail, "Password123!", null)))
				.andExpect(status().isCreated());
		mockMvc.perform(post("/internal/auth/login").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\":\"" + registerEmail + "\",\"password\":\"Password123!\"}"))
				.andExpect(status().isOk());
	}

	@Test
	void registerValidatesDataRolesAndPasswordHash() throws Exception {
		String email = uniqueEmail();
		String password = "Password123!";
		MvcResult result = mockMvc.perform(post("/internal/auth/register").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON).content(registerJson(email, password, null)))
				.andExpect(status().isCreated()).andReturn();
		assertThat(read(result, "id").asString()).isNotBlank();

		String storedHash = jdbcTemplate.queryForObject(
				"SELECT password_hash FROM usuario WHERE email = ?", String.class, email);
		assertThat(storedHash).startsWith("$2").isNotEqualTo(password);

		mockMvc.perform(post("/internal/auth/register").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON)
				.content(registerJson(email.toUpperCase(), "Another123!", null)))
				.andExpect(status().isConflict());

		// El DTO valida @Email antes de que el servicio pueda aplicar trim(), por eso los espacios se rechazan.
		mockMvc.perform(post("/internal/auth/register").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON)
				.content(registerJson("  " + email + "  ", "Another123!", null)))
				.andExpect(status().isBadRequest());

		mockMvc.perform(post("/internal/auth/register").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"name\":\"Test User\",\"email\":\"bad-email\",\"password\":\"Password123!\",\"birthDate\":\"2000-01-01\"}"))
				.andExpect(status().isBadRequest());
		mockMvc.perform(post("/internal/auth/register").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON)
				.content(registerJson(uniqueEmail(), "short", null)))
				.andExpect(status().isBadRequest());
		mockMvc.perform(post("/internal/auth/register").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON)
				.content(registerJson(uniqueEmail(), "Password123!", null, "User",
						LocalDate.now().plusDays(1).toString())))
				.andExpect(status().isBadRequest());
		mockMvc.perform(post("/internal/auth/register").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"name\":\"" + "N".repeat(101) + "\",\"email\":\"" + uniqueEmail()
						+ "\",\"password\":\"Password123!\",\"birthDate\":\"2000-01-01\"}"))
				.andExpect(status().isBadRequest());
		mockMvc.perform(post("/internal/auth/register").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON)
				.content(registerJson(uniqueEmail(), "Password123!", "ADMIN")))
				.andExpect(status().isBadRequest());

		String athleteEmail = uniqueEmail();
		mockMvc.perform(post("/internal/auth/register").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON).content(registerJson(athleteEmail, "Password123!", null)))
				.andExpect(status().isCreated());
		assertThat(jdbcTemplate.queryForObject("SELECT rol FROM usuario WHERE email = ?", String.class, athleteEmail))
				.isEqualTo("ATLETA");

		String coachEmail = uniqueEmail();
		mockMvc.perform(post("/internal/auth/register").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON).content(registerJson(coachEmail, "Password123!", "ENTRENADOR")))
				.andExpect(status().isCreated());
		assertThat(jdbcTemplate.queryForObject("SELECT rol FROM usuario WHERE email = ?", String.class, coachEmail))
				.isEqualTo("ENTRENADOR");
	}

	@Test
	void loginResponsesDoNotDistinguishUnknownAndWrongPasswordUsersAndInactiveIsUnauthorized() throws Exception {
		String email = uniqueEmail();
		register(email, "Password123!");
		MvcResult wrong = mockMvc.perform(post("/internal/auth/login").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\":\"" + email + "\",\"password\":\"WrongPassword!\"}"))
				.andReturn();
		MvcResult missing = mockMvc.perform(post("/internal/auth/login").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\":\"missing-" + UUID.randomUUID() + "@integration.test\",\"password\":\"WrongPassword!\"}"))
				.andReturn();
		assertThat(wrong.getResponse().getStatus()).isEqualTo(401);
		assertThat(missing.getResponse().getStatus()).isEqualTo(401);
		JsonNode wrongBody = objectMapper.readTree(wrong.getResponse().getContentAsByteArray());
		JsonNode missingBody = objectMapper.readTree(missing.getResponse().getContentAsByteArray());
		assertThat(missingBody.get("status").asInt()).isEqualTo(wrongBody.get("status").asInt());
		assertThat(missingBody.get("message").asString()).isEqualTo(wrongBody.get("message").asString());
		assertThat(missingBody.has("timestamp")).isTrue();
		assertThat(wrongBody.has("timestamp")).isTrue();

		MvcResult ok = mockMvc.perform(post("/internal/auth/login").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\":\"" + email + "\",\"password\":\"Password123!\"}"))
				.andExpect(status().isOk()).andReturn();
		JsonNode login = read(ok);
		assertThat(login.get("userId").asString()).isNotBlank();
		assertThat(login.get("role").asString()).isNotBlank();
		assertThat(login.get("refreshToken").asString()).isNotBlank();

		String inactiveEmail = uniqueEmail();
		register(inactiveEmail, "Password123!");
		jdbcTemplate.update("UPDATE usuario SET activo = FALSE WHERE email = ?", inactiveEmail);
		mockMvc.perform(post("/internal/auth/login").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\":\"" + inactiveEmail + "\",\"password\":\"Password123!\"}"))
				.andExpect(status().isUnauthorized());

		mockMvc.perform(post("/internal/auth/login").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\":\"" + inactiveEmail + "\",\"password\":\"" + "x".repeat(73) + "\"}"))
				.andExpect(status().isBadRequest());

		MvcResult utf8TooManyBytes = mockMvc.perform(post("/internal/auth/login")
				.header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\":\"" + email + "\",\"password\":\"" + "ñ".repeat(40) + "\"}"))
				.andReturn();
		assertThat(utf8TooManyBytes.getResponse().getStatus()).isEqualTo(401);
		JsonNode utf8TooManyBytesBody = objectMapper.readTree(
				utf8TooManyBytes.getResponse().getContentAsByteArray());
		assertThat(utf8TooManyBytesBody.get("status").asInt()).isEqualTo(wrongBody.get("status").asInt());
		assertThat(utf8TooManyBytesBody.get("message").asString()).isEqualTo(wrongBody.get("message").asString());
	}

	@Test
	void loginStoresOnlySha256HashWithSevenDayExpiration() throws Exception {
		String email = uniqueEmail();
		register(email, "Password123!");
		MvcResult login = mockMvc.perform(post("/internal/auth/login").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\":\"" + email + "\",\"password\":\"Password123!\"}"))
				.andExpect(status().isOk()).andReturn();
		String token = read(login, "refreshToken").asString();
		String hash = sha256(token);
		Map<String, Object> row = jdbcTemplate.queryForMap(
				"SELECT token_hash, creado_en, expira_en FROM refresh_token r JOIN usuario u ON u.id=r.usuario_id WHERE u.email=?",
				email);
		assertThat(row.get("token_hash").toString()).isEqualTo(hash).matches("[0-9a-f]{64}");
		assertThat(row.get("token_hash").toString()).isNotEqualTo(token);
		LocalDateTime created = ((Timestamp) row.get("creado_en")).toLocalDateTime();
		LocalDateTime expires = ((Timestamp) row.get("expira_en")).toLocalDateTime();
		assertThat(created.plusDays(7)).isEqualTo(expires);
	}

	@Test
	void refreshRotatesAndReuseRevokesNewToken() throws Exception {
		String email = uniqueEmail();
		register(email, "Password123!");
		String oldToken = login(email, "Password123!");
		String newToken = refresh(oldToken);
		assertThat(newToken).isNotEqualTo(oldToken);

		mockMvc.perform(post("/internal/auth/refresh").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON).content("{\"refreshToken\":\"" + oldToken + "\"}"))
				.andExpect(status().isUnauthorized());
		mockMvc.perform(post("/internal/auth/refresh").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON).content("{\"refreshToken\":\"" + newToken + "\"}"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void refreshRejectsExpiredAndInactiveUserTokensAndRevokesInactiveUsersTokens() throws Exception {
		String email = uniqueEmail();
		register(email, "Password123!");
		Integer userId = jdbcTemplate.queryForObject("SELECT id FROM usuario WHERE email=?", Integer.class, email);
		String expiredToken = "expired-" + UUID.randomUUID();
		jdbcTemplate.update("""
				INSERT INTO refresh_token (usuario_id, token_hash, expira_en, revocado, creado_en)
				VALUES (?, ?, ?, FALSE, ?)
				""", userId, sha256(expiredToken), LocalDateTime.now().minusDays(1), LocalDateTime.now().minusDays(8));
		mockMvc.perform(post("/internal/auth/refresh").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON).content("{\"refreshToken\":\"" + expiredToken + "\"}"))
				.andExpect(status().isUnauthorized());

		String inactiveEmail = uniqueEmail();
		register(inactiveEmail, "Password123!");
		String inactiveToken = login(inactiveEmail, "Password123!");
		jdbcTemplate.update("UPDATE usuario SET activo=FALSE WHERE email=?", inactiveEmail);
		mockMvc.perform(post("/internal/auth/refresh").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON).content("{\"refreshToken\":\"" + inactiveToken + "\"}"))
				.andExpect(status().isUnauthorized());
		Integer inactiveId = jdbcTemplate.queryForObject("SELECT id FROM usuario WHERE email=?", Integer.class, inactiveEmail);
		assertThat(jdbcTemplate.queryForObject(
				"SELECT COUNT(*) FROM refresh_token WHERE usuario_id=? AND revocado=FALSE", Integer.class, inactiveId))
				.isZero();
	}

	@Test
	void simultaneousRefreshAllowsExactlyOneSuccess() throws Exception {
		String email = uniqueEmail();
		register(email, "Password123!");
		String token = login(email, "Password123!");
		ExecutorService executor = Executors.newFixedThreadPool(2);
		try {
			Callable<Integer> call = () -> mockMvc.perform(post("/internal/auth/refresh")
					.header("X-Internal-API-Key", API_KEY).contentType(MediaType.APPLICATION_JSON)
					.content("{\"refreshToken\":\"" + token + "\"}")).andReturn().getResponse().getStatus();
			Future<Integer> one = executor.submit(call);
			Future<Integer> two = executor.submit(call);
			assertThat(java.util.List.of(one.get(), two.get())).filteredOn(status -> status == 200).hasSize(1);
		} finally {
			executor.shutdownNow();
		}
	}

	@Test
	void logoutRevokesTokenAndWrongOrMalformedUserIdIsUnauthorized() throws Exception {
		String email = uniqueEmail();
		register(email, "Password123!");
		String token = login(email, "Password123!");
		Integer userId = jdbcTemplate.queryForObject("SELECT id FROM usuario WHERE email=?", Integer.class, email);

		mockMvc.perform(post("/internal/auth/logout").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"userId\":\"" + (userId + 100000) + "\",\"refreshToken\":\"" + token + "\"}"))
				.andExpect(status().isUnauthorized());
		mockMvc.perform(post("/internal/auth/refresh").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON).content("{\"refreshToken\":\"" + token + "\"}"))
				.andExpect(status().isOk());

		String token2 = login(email, "Password123!");
		mockMvc.perform(post("/internal/auth/logout").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"userId\":\"abc\",\"refreshToken\":\"" + token2 + "\"}"))
				.andExpect(status().isUnauthorized());
		mockMvc.perform(post("/internal/auth/logout").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"userId\":\"" + userId + "\",\"refreshToken\":\"" + token2 + "\"}"))
				.andExpect(status().isNoContent());
		mockMvc.perform(post("/internal/auth/refresh").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON).content("{\"refreshToken\":\"" + token2 + "\"}"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void errorsHaveConsistentErrorEnvelope() throws Exception {
		mockMvc.perform(get("/internal/auth/unknown").header("X-Internal-API-Key", API_KEY))
				.andExpect(status().isNotFound()).andExpect(result -> assertErrorEnvelope(result));
		mockMvc.perform(get("/internal/auth/login").header("X-Internal-API-Key", API_KEY))
				.andExpect(status().isMethodNotAllowed()).andExpect(result -> assertErrorEnvelope(result));
		mockMvc.perform(post("/internal/auth/login").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON).content("{"))
				.andExpect(status().isBadRequest()).andExpect(result -> assertErrorEnvelope(result));
	}

	@ExtendWith(OutputCaptureExtension.class)
	@Test
	void logsDoNotExposePasswordRefreshTokenOrHash(CapturedOutput output) throws Exception {
		String email = uniqueEmail();
		String password = "LogSecret123!";
		register(email, password);
		String token = login(email, password);
		String hash = sha256(token);
		refresh(token);
		String logs = output.getOut() + output.getErr();
		assertThat(logs).doesNotContain(password).doesNotContain(token).doesNotContain(hash);
	}

	private void register(String email, String password) throws Exception {
		mockMvc.perform(post("/internal/auth/register").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON).content(registerJson(email, password, null)))
				.andExpect(status().isCreated());
	}

	private String login(String email, String password) throws Exception {
		MvcResult result = mockMvc.perform(post("/internal/auth/login").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"))
				.andExpect(status().isOk()).andReturn();
		return read(result, "refreshToken").asString();
	}

	private String refresh(String token) throws Exception {
		MvcResult result = mockMvc.perform(post("/internal/auth/refresh").header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON).content("{\"refreshToken\":\"" + token + "\"}"))
				.andExpect(status().isOk()).andReturn();
		return read(result, "refreshToken").asString();
	}

	private String registerJson(String email, String password, String role) {
		return registerJson(email, password, role, "Test User", "2000-01-01");
	}

	private String registerJson(String email, String password, String role, String name, String birthDate) {
		StringBuilder json = new StringBuilder("{\"name\":\"").append(name)
				.append("\",\"email\":\"").append(email)
				.append("\",\"password\":\"").append(password)
				.append("\",\"birthDate\":\"").append(birthDate).append("\"");
		if (role != null) {
			json.append(",\"role\":\"").append(role).append("\"");
		}
		return json.append("}").toString();
	}

	private String uniqueEmail() {
		return "auth-" + UUID.randomUUID() + "@integration.test";
	}

	private JsonNode read(MvcResult result) throws Exception {
		return objectMapper.readTree(result.getResponse().getContentAsByteArray());
	}

	private JsonNode read(MvcResult result, String field) throws Exception {
		return read(result).get(field);
	}

	private String sha256(String value) {
		try {
			return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(
					value.getBytes(StandardCharsets.UTF_8)));
		} catch (Exception exception) {
			throw new IllegalStateException(exception);
		}
	}

	private void assertErrorEnvelope(MvcResult result) throws Exception {
		JsonNode body = read(result);
		assertThat(body.has("status")).isTrue();
		assertThat(body.has("message")).isTrue();
		assertThat(body.has("timestamp")).isTrue();
	}
}

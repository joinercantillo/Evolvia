package com.riwi.evolvia.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.sql.Connection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.core.io.ClassPathResource;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.ScriptUtils;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class EvolviaApplicationTests {

	private static final List<String> EXPECTED_DER_TABLES = List.of(
			"usuario",
			"perfil_fisico",
			"objetivo",
			"limitacion",
			"entrenador",
			"consentimiento_entrenador",
			"ranking_entrenador",
			"ejercicio",
			"contraindicacion",
			"recomendacion_ia",
			"consulta_asesoria",
			"medicion_antropometrica",
			"registro_progreso",
			"programa_entrenamiento",
			"semana_programa",
			"sesion_entrenamiento",
			"detalle_sesion",
			"notificaciones"
	);

	@LocalServerPort
	private int port;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	@Autowired
	private DataSource dataSource;

	@Test
	void flywayCreatesAllEighteenDerTablesFromEmptyDatabase() {
		List<String> existingTables = jdbcTemplate.queryForList(
				"SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'",
				String.class
		);

		assertThat(existingTables).containsAll(EXPECTED_DER_TABLES);
	}

	@Test
	void seedDataIsIdempotentWhenExecutedMultipleTimes() throws Exception {
		Map<String, Integer> countsBefore = captureTableCounts();
		assertThat(countsBefore.values()).allSatisfy(count -> assertThat(count).isGreaterThanOrEqualTo(1));

		try (Connection connection = dataSource.getConnection()) {
			ScriptUtils.executeSqlScript(connection, new ClassPathResource("db/seed/R__seed_dev_data.sql"));
		}

		Map<String, Integer> countsAfter = captureTableCounts();
		assertThat(countsAfter).isEqualTo(countsBefore);
	}

	@Test
	void schemaEnforcesUniqueForeignAndCheckConstraints() {
		// UK en usuario.email
		assertThatThrownBy(() -> jdbcTemplate.update(
				"INSERT INTO usuario (nombre, email, password_hash, rol) VALUES (?, ?, ?, ?)",
				"Duplicado", "atleta.demo@evolvia.test", "hash", "ATLETA"
		)).isInstanceOf(DataIntegrityViolationException.class);

		// CHECK en usuario.rol
		assertThatThrownBy(() -> jdbcTemplate.update(
				"INSERT INTO usuario (nombre, email, password_hash, rol) VALUES (?, ?, ?, ?)",
				"Rol Invalido", "rol.invalido@evolvia.test", "hash", "SUPERUSER"
		)).isInstanceOf(DataIntegrityViolationException.class);

		// UK 1:1 en perfil_fisico.usuario_id
		assertThatThrownBy(() -> jdbcTemplate.update(
				"INSERT INTO perfil_fisico (usuario_id, estatura_cm, peso_kg) VALUES (1, 170.0, 70.0)"
		)).isInstanceOf(DataIntegrityViolationException.class);

		// UK 1:1 en entrenador.usuario_id
		assertThatThrownBy(() -> jdbcTemplate.update(
				"INSERT INTO entrenador (usuario_id) VALUES (2)"
		)).isInstanceOf(DataIntegrityViolationException.class);

		// UK 1:1 en consentimiento_entrenador.entrenador_id
		assertThatThrownBy(() -> jdbcTemplate.update(
				"INSERT INTO consentimiento_entrenador (entrenador_id, acepta_tratamiento_datos) VALUES (1, TRUE)"
		)).isInstanceOf(DataIntegrityViolationException.class);

		// UK compuesta (entrenador_id, usuario_id) en ranking_entrenador
		assertThatThrownBy(() -> jdbcTemplate.update(
				"INSERT INTO ranking_entrenador (entrenador_id, usuario_id, puntuacion) VALUES (1, 1, 4.5)"
		)).isInstanceOf(DataIntegrityViolationException.class);

		// CHECK rango 1.0..5.0 en ranking_entrenador.puntuacion
		assertThatThrownBy(() -> jdbcTemplate.update(
				"INSERT INTO ranking_entrenador (entrenador_id, usuario_id, puntuacion) VALUES (1, 3, 6.0)"
		)).isInstanceOf(DataIntegrityViolationException.class);

		// FK en registro_progreso hacia usuario y medicion_antropometrica
		assertThatThrownBy(() -> jdbcTemplate.update(
				"INSERT INTO registro_progreso (usuario_id, medicion_id, fecha, indicador, valor) VALUES (99999, 1, CURRENT_DATE, 'peso_kg', 70.0)"
		)).isInstanceOf(DataIntegrityViolationException.class);

		assertThatThrownBy(() -> jdbcTemplate.update(
				"INSERT INTO registro_progreso (usuario_id, medicion_id, fecha, indicador, valor) VALUES (1, 99999, CURRENT_DATE, 'peso_kg', 70.0)"
		)).isInstanceOf(DataIntegrityViolationException.class);

		// CHECK en notificaciones.tipo
		assertThatThrownBy(() -> jdbcTemplate.update(
				"INSERT INTO notificaciones (usuario_id, tipo, titulo, mensaje) VALUES (1, 'TIPO_NO_VALIDO', 'Aviso', 'Detalle')"
		)).isInstanceOf(DataIntegrityViolationException.class);
	}

	@Test
	void healthAndReadinessEndpointsVerifyPostgresDependency() throws Exception {
		HttpClient client = HttpClient.newHttpClient();

		HttpResponse<String> healthResponse = client.send(
				HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/actuator/health")).GET().build(),
				HttpResponse.BodyHandlers.ofString()
		);
		assertThat(healthResponse.statusCode()).isEqualTo(200);
		assertThat(healthResponse.body())
				.contains("\"status\":\"UP\"")
				.contains("\"db\":{")
				.contains("\"database\":\"PostgreSQL\"");

		HttpResponse<String> readinessResponse = client.send(
				HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/actuator/health/readiness")).GET().build(),
				HttpResponse.BodyHandlers.ofString()
		);
		assertThat(readinessResponse.statusCode()).isEqualTo(200);
		assertThat(readinessResponse.body())
				.contains("\"status\":\"UP\"")
				.contains("\"db\":{")
				.contains("\"database\":\"PostgreSQL\"")
				.contains("\"readinessState\":{\"status\":\"UP\"}");
	}

	private Map<String, Integer> captureTableCounts() {
		Map<String, Integer> counts = new LinkedHashMap<>();
		for (String table : EXPECTED_DER_TABLES) {
			Integer count = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM " + table, Integer.class);
			counts.put(table, count);
		}
		return counts;
	}
}

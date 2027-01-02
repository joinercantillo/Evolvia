package com.riwi.evolvia.integration;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("test")
class RefreshTokenMigrationTests {

	@Autowired
	private JdbcTemplate jdbcTemplate;

	@Test
	void flywayAppliesV2AndRefreshTokenTokenHashIsUnique() {
		Integer appliedMigrations = jdbcTemplate.queryForObject(
				"""
				SELECT COUNT(*)
				FROM flyway_schema_history
				WHERE version = '2' AND success
				""",
				Integer.class
		);
		assertThat(appliedMigrations).isEqualTo(1);

		Integer refreshTokenTables = jdbcTemplate.queryForObject(
				"""
				SELECT COUNT(*)
				FROM information_schema.tables
				WHERE table_schema = 'public'
				  AND table_name = 'refresh_token'
				  AND table_type = 'BASE TABLE'
				""",
				Integer.class
		);
		assertThat(refreshTokenTables).isEqualTo(1);

		String uniqueColumn = jdbcTemplate.queryForObject(
				"""
				SELECT a.attname
				FROM pg_constraint c
				JOIN pg_attribute a
				  ON a.attrelid = c.conrelid
				 AND a.attnum = ANY(c.conkey)
				WHERE c.conrelid = 'public.refresh_token'::regclass
				  AND c.conname = 'uk_refresh_token_token_hash'
				  AND c.contype = 'u'
				""",
				String.class
		);
		assertThat(uniqueColumn).isEqualTo("token_hash");
	}
}

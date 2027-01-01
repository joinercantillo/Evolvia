package com.riwi.evolvia.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SeedAuthIntegrationTests {

	private static final String API_KEY = "evolvia-test-internal-key";
	private static final String SEED_EMAIL = "atleta.demo@evolvia.test";

	@Autowired
	private MockMvc mockMvc;

	@Test
	void seedUserCanLoginWithDevelopmentPassword() throws Exception {
		mockMvc.perform(post("/internal/auth/login")
				.header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"email":"%s","password":"Evolvia#Dev2026"}
						""".formatted(SEED_EMAIL)))
				.andExpect(status().isOk());
	}

	@Test
	void seedUserRejectsIncorrectPassword() throws Exception {
		mockMvc.perform(post("/internal/auth/login")
				.header("X-Internal-API-Key", API_KEY)
				.contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"email":"%s","password":"Incorrecta#2026"}
						""".formatted(SEED_EMAIL)))
				.andExpect(status().isUnauthorized());
	}
}

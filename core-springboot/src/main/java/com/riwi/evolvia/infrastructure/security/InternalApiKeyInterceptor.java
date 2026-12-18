package com.riwi.evolvia.infrastructure.security;

import tools.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

@Component
public class InternalApiKeyInterceptor implements HandlerInterceptor {
	private final String internalApiKey;
	private final ObjectMapper objectMapper;

	public InternalApiKeyInterceptor(
			@Value("${evolvia.internal-api-key}") String internalApiKey,
			ObjectMapper objectMapper
	) {
		if (internalApiKey == null || internalApiKey.isBlank()) {
			throw new IllegalStateException("evolvia.internal-api-key no está configurada");
		}
		this.internalApiKey = internalApiKey;
		this.objectMapper = objectMapper;
	}

	@Override
	public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {
		String requestApiKey = request.getHeader("X-Internal-API-Key");
		boolean authorized = requestApiKey != null && !requestApiKey.isBlank() && MessageDigest.isEqual(
				requestApiKey.getBytes(StandardCharsets.UTF_8),
				internalApiKey.getBytes(StandardCharsets.UTF_8)
		);
		if (authorized) {
			return true;
		}
		response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
		response.setContentType("application/json");
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("status", 401);
		body.put("message", "No autorizado");
		body.put("timestamp", Instant.now().toString());
		objectMapper.writeValue(response.getOutputStream(), body);
		return false;
	}
}

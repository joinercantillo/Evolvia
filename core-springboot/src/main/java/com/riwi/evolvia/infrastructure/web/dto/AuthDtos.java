package com.riwi.evolvia.infrastructure.web.dto;

import com.riwi.evolvia.domain.UserRole;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public final class AuthDtos {
	private AuthDtos() {
	}

	public record RegisterRequest(
			@NotBlank @Size(max = 100) String name,
			@NotBlank @Email @Size(max = 255) String email,
			@NotBlank @Size(min = 8, max = 72) String password,
			LocalDate birthDate,
			String role
	) {
	}

	public record RegisterResponse(String id) {
	}

	public record LoginRequest(
			@NotBlank @Email @Size(max = 255) String email,
			@NotBlank @Size(max = 72) String password
	) {
	}

	public record RefreshRequest(
			@NotBlank @Size(max = 512) String refreshToken
	) {
	}

	public record LogoutRequest(
			@NotBlank @Size(max = 20) String userId,
			@NotBlank @Size(max = 512) String refreshToken
	) {
	}

	public record LoginResponse(String userId, UserRole role, String refreshToken) {
	}
}

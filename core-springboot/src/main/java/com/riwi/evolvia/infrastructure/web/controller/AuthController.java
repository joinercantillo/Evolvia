package com.riwi.evolvia.infrastructure.web.controller;

import com.riwi.evolvia.application.ports.input.AuthUseCases;
import com.riwi.evolvia.application.ports.input.AuthUseCases.LoginResult;
import com.riwi.evolvia.infrastructure.web.dto.AuthDtos.LoginRequest;
import com.riwi.evolvia.infrastructure.web.dto.AuthDtos.LoginResponse;
import com.riwi.evolvia.infrastructure.web.dto.AuthDtos.LogoutRequest;
import com.riwi.evolvia.infrastructure.web.dto.AuthDtos.RefreshRequest;
import com.riwi.evolvia.infrastructure.web.dto.AuthDtos.RegisterRequest;
import com.riwi.evolvia.infrastructure.web.dto.AuthDtos.RegisterResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/internal/auth")
public class AuthController {
	private final AuthUseCases auth;

	public AuthController(AuthUseCases auth) {
		this.auth = auth;
	}

	@PostMapping("/register")
	public ResponseEntity<RegisterResponse> register(@Valid @RequestBody RegisterRequest request) {
		AuthUseCases.RegisterResult result = auth.register(
				request.name(),
				request.email(),
				request.password(),
				request.birthDate(),
				request.role()
		);
		return ResponseEntity.status(HttpStatus.CREATED).body(new RegisterResponse(result.id()));
	}

	@PostMapping("/login")
	public LoginResponse login(@Valid @RequestBody LoginRequest request) {
		LoginResult result = auth.login(request.email(), request.password());
		return new LoginResponse(result.userId(), result.role(), result.refreshToken());
	}

	@PostMapping("/refresh")
	public LoginResponse refresh(@Valid @RequestBody RefreshRequest request) {
		LoginResult result = auth.refresh(request.refreshToken());
		return new LoginResponse(result.userId(), result.role(), result.refreshToken());
	}

	@PostMapping("/logout")
	public ResponseEntity<Void> logout(@Valid @RequestBody LogoutRequest request) {
		auth.logout(request.userId(), request.refreshToken());
		return ResponseEntity.noContent().build();
	}
}

package com.riwi.evolvia.application.service;

import com.riwi.evolvia.application.ports.input.AuthUseCases;
import com.riwi.evolvia.application.ports.output.RefreshTokenRepositoryPort;
import com.riwi.evolvia.application.ports.output.UserRepositoryPort;
import com.riwi.evolvia.application.service.AuthExceptions.BadRequestException;
import com.riwi.evolvia.application.service.AuthExceptions.ConflictException;
import com.riwi.evolvia.application.service.AuthExceptions.UnauthorizedException;
import com.riwi.evolvia.domain.RefreshToken;
import com.riwi.evolvia.domain.User;
import com.riwi.evolvia.domain.UserRole;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HexFormat;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService implements AuthUseCases {
	private static final String LOGIN_UNAUTHORIZED_MESSAGE = "Credenciales inválidas";
	private final UserRepositoryPort users;
	private final RefreshTokenRepositoryPort refreshTokens;
	private final BCryptPasswordEncoder passwordEncoder;
	private final SecureRandom secureRandom = new SecureRandom();
	private final int refreshTokenExpirationDays;
	private final String dummyPasswordHash;

	public AuthService(
			UserRepositoryPort users,
			RefreshTokenRepositoryPort refreshTokens,
			BCryptPasswordEncoder passwordEncoder,
			@Value("${evolvia.refresh-token-expiration-days}") int refreshTokenExpirationDays
	) {
		this.users = users;
		this.refreshTokens = refreshTokens;
		this.passwordEncoder = passwordEncoder;
		this.refreshTokenExpirationDays = refreshTokenExpirationDays;
		this.dummyPasswordHash = passwordEncoder.encode("dummy-password-for-timing");
	}

	@Override
	@Transactional
	public RegisterResult register(String name, String email, String password, LocalDate birthDate, String role) {
		String normalizedEmail = email.trim().toLowerCase();
		validatePassword(password);
		if (birthDate != null && birthDate.isAfter(LocalDate.now())) {
			throw new BadRequestException("La fecha de nacimiento no puede ser futura");
		}
		UserRole requestedRole = parseRegistrationRole(role);
		if (users.existsByEmail(normalizedEmail)) {
			throw new ConflictException("El email ya está registrado");
		}
		User saved = users.save(new User(
				null,
				name,
				normalizedEmail,
				passwordEncoder.encode(password),
				requestedRole,
				true,
				birthDate,
				null,
				LocalDate.now()
		));
		return new RegisterResult(saved.id().toString());
	}

	@Override
	@Transactional
	public LoginResult login(String email, String password) {
		if (password == null || password.getBytes(StandardCharsets.UTF_8).length > 72) {
			throw new UnauthorizedException(LOGIN_UNAUTHORIZED_MESSAGE);
		}
		String normalizedEmail = email.trim().toLowerCase();
		User user = users.findByEmail(normalizedEmail).orElse(null);
		boolean passwordMatches = passwordEncoder.matches(password, user == null ? dummyPasswordHash : user.passwordHash());
		if (user == null || !passwordMatches || !user.active()) {
			throw new UnauthorizedException(LOGIN_UNAUTHORIZED_MESSAGE);
		}
		return new LoginResult(user.id().toString(), user.role(), issueRefreshToken(user.id()));
	}

	@Override
	@Transactional(noRollbackFor = UnauthorizedException.class)
	public LoginResult refresh(String refreshTokenValue) {
		String hash = hash(refreshTokenValue);
		RefreshToken stored = refreshTokens.findByTokenHash(hash).orElseThrow(
				() -> new UnauthorizedException("Refresh token inválido")
		);
		if (stored.revoked()) {
			refreshTokens.revokeAllForUser(stored.userId());
			throw new UnauthorizedException("Refresh token inválido");
		}
		if (stored.expiresAt().isBefore(LocalDateTime.now()) || stored.expiresAt().isEqual(LocalDateTime.now())) {
			throw new UnauthorizedException("Refresh token inválido");
		}
		User user = users.findById(stored.userId()).orElseThrow(
				() -> new UnauthorizedException("Refresh token inválido")
		);
		if (!user.active()) {
			refreshTokens.revokeAllForUser(stored.userId());
			throw new UnauthorizedException("Refresh token inválido");
		}
		if (!refreshTokens.revokeIfActive(stored.id())) {
			refreshTokens.revokeAllForUser(stored.userId());
			throw new UnauthorizedException("Refresh token inválido");
		}
		String newToken = issueRefreshToken(user.id());
		return new LoginResult(user.id().toString(), user.role(), newToken);
	}

	@Override
	@Transactional
	public void logout(String userId, String refreshTokenValue) {
		Integer parsedUserId;
		try {
			parsedUserId = Integer.valueOf(userId);
		} catch (NumberFormatException exception) {
			throw new UnauthorizedException("No autorizado");
		}
		RefreshToken stored = refreshTokens.findByTokenHash(hash(refreshTokenValue)).orElseThrow(
				() -> new UnauthorizedException("No autorizado")
		);
		if (!stored.userId().equals(parsedUserId)) {
			throw new UnauthorizedException("No autorizado");
		}
		if (!stored.revoked()) {
			refreshTokens.revokeIfActive(stored.id());
		}
	}

	private String issueRefreshToken(Integer userId) {
		byte[] bytes = new byte[32];
		secureRandom.nextBytes(bytes);
		String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
		LocalDateTime now = LocalDateTime.now();
		refreshTokens.save(new RefreshToken(
				null,
				userId,
				hash(token),
				now.plusDays(refreshTokenExpirationDays),
				false,
				now
		));
		return token;
	}

	private void validatePassword(String password) {
		if (password == null || password.length() < 8 || password.length() > 72
				|| password.getBytes(StandardCharsets.UTF_8).length > 72) {
			throw new BadRequestException("La contraseña debe tener entre 8 y 72 caracteres");
		}
	}

	private UserRole parseRegistrationRole(String role) {
		if (role == null || role.isBlank() || "ATLETA".equalsIgnoreCase(role.trim())) {
			return UserRole.ATLETA;
		}
		if ("ENTRENADOR".equalsIgnoreCase(role.trim())) {
			return UserRole.ENTRENADOR;
		}
		throw new BadRequestException("Rol inválido");
	}

	private String hash(String token) {
		try {
			byte[] digest = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
			return HexFormat.of().formatHex(digest);
		} catch (java.security.NoSuchAlgorithmException exception) {
			throw new IllegalStateException("SHA-256 no disponible", exception);
		}
	}
}

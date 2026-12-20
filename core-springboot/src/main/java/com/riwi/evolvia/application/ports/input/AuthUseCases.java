package com.riwi.evolvia.application.ports.input;

import com.riwi.evolvia.domain.UserRole;
import java.time.LocalDate;

public interface AuthUseCases {
	RegisterResult register(String name, String email, String password, LocalDate birthDate, String role);

	LoginResult login(String email, String password);

	LoginResult refresh(String refreshToken);

	void logout(String userId, String refreshToken);

	record RegisterResult(String id) {
	}

	record LoginResult(String userId, UserRole role, String refreshToken) {
	}
}

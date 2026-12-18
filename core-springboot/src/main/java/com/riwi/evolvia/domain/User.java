package com.riwi.evolvia.domain;

import java.time.LocalDate;

public record User(
		Integer id,
		String name,
		String email,
		String passwordHash,
		UserRole role,
		boolean active,
		LocalDate birthDate,
		String gender,
		LocalDate registrationDate
) {
}

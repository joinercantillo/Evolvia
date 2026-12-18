package com.riwi.evolvia.application.ports.output;

import com.riwi.evolvia.domain.User;
import java.util.Optional;

public interface UserRepositoryPort {
	Optional<User> findByEmail(String email);

	Optional<User> findById(Integer id);

	boolean existsByEmail(String email);

	User save(User user);
}

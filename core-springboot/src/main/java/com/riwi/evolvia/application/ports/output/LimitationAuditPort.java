package com.riwi.evolvia.application.ports.output;

import com.riwi.evolvia.domain.UserRole;

public interface LimitationAuditPort {
	void record(
			Integer actorUserId,
			UserRole actorRole,
			Integer targetUserId,
			Integer limitationId,
			String action,
			String detail
	);
}

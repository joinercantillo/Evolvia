package com.riwi.evolvia.infrastructure.jpa.adapter;

import com.riwi.evolvia.application.ports.output.LimitationAuditPort;
import com.riwi.evolvia.domain.UserRole;
import com.riwi.evolvia.infrastructure.jpa.entity.AuditoriaLimitacionEntity;
import com.riwi.evolvia.infrastructure.jpa.repository.AuditoriaLimitacionJpaRepository;
import java.time.LocalDateTime;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Component
public class LimitationAuditAdapter implements LimitationAuditPort {
	private static final Logger AUDIT_LOGGER = LoggerFactory.getLogger("AUDIT.LIMITATION");
	private final AuditoriaLimitacionJpaRepository repository;

	public LimitationAuditAdapter(AuditoriaLimitacionJpaRepository repository) {
		this.repository = repository;
	}

	@Override
	@Transactional(propagation = Propagation.REQUIRES_NEW)
	public void record(
			Integer actorUserId,
			UserRole actorRole,
			Integer targetUserId,
			Integer limitationId,
			String action,
			String detail
	) {
		AuditoriaLimitacionEntity entity = new AuditoriaLimitacionEntity();
		entity.setActorUserId(actorUserId);
		entity.setActorRole(actorRole);
		entity.setTargetUserId(targetUserId);
		entity.setLimitationId(limitationId);
		entity.setAction(action);
		entity.setDetail(truncate(detail, 255));
		entity.setEventTimestamp(LocalDateTime.now());
		repository.save(entity);

		// Log estructurado sin PII ni descripciones médicas en claro
		AUDIT_LOGGER.info(
				"action={} actorUserId={} actorRole={} targetUserId={} limitationId={} detail={}",
				action,
				actorUserId,
				actorRole,
				targetUserId,
				limitationId,
				truncate(detail, 255)
		);
	}

	private String truncate(String value, int maxLength) {
		if (value == null) {
			return null;
		}
		return value.length() <= maxLength ? value : value.substring(0, maxLength);
	}
}

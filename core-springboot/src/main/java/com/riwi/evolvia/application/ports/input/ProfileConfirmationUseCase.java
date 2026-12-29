package com.riwi.evolvia.application.ports.input;

import java.time.Instant;
import java.util.List;

public interface ProfileConfirmationUseCase {
	ConfirmationResult applyConfirmations(ApplyConfirmationsCommand command);

	record ProposalItem(
			String proposalId,
			String entity,
			String attribute,
			Object value,
			String dataType,
			String evidence,
			String confirmedAt
	) {
	}

	record ApplyConfirmationsCommand(
			String userId,
			String conversationId,
			String schemaVersion,
			String adapterVersion,
			String idempotencyKey,
			List<ProposalItem> proposals
	) {
	}

	record ConfirmationResult(
			String userId,
			String conversationId,
			int appliedCount,
			List<String> appliedEntities,
			Instant appliedAt
	) {
	}
}

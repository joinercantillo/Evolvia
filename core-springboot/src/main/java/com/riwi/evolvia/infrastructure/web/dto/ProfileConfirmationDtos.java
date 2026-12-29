package com.riwi.evolvia.infrastructure.web.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.List;

public final class ProfileConfirmationDtos {
	private ProfileConfirmationDtos() {
	}

	public record ProposalPayload(
			@NotBlank String proposalId,
			@NotBlank String entity,
			@NotBlank String attribute,
			Object value,
			String dataType,
			String evidence,
			String confirmedAt
	) {
	}

	public record ProfileConfirmationRequest(
			@NotBlank String userId,
			@NotBlank String conversationId,
			String schemaVersion,
			String adapterVersion,
			@NotNull List<@Valid ProposalPayload> proposals
	) {
	}

	public record ProfileConfirmationResponse(
			String userId,
			String conversationId,
			int appliedCount,
			List<String> appliedEntities,
			Instant appliedAt
	) {
	}
}

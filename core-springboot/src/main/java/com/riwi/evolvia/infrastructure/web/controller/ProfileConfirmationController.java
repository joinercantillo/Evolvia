package com.riwi.evolvia.infrastructure.web.controller;

import com.riwi.evolvia.application.ports.input.ProfileConfirmationUseCase;
import com.riwi.evolvia.application.ports.input.ProfileConfirmationUseCase.ApplyConfirmationsCommand;
import com.riwi.evolvia.application.ports.input.ProfileConfirmationUseCase.ConfirmationResult;
import com.riwi.evolvia.application.ports.input.ProfileConfirmationUseCase.ProposalItem;
import com.riwi.evolvia.infrastructure.web.dto.ProfileConfirmationDtos.ProfileConfirmationRequest;
import com.riwi.evolvia.infrastructure.web.dto.ProfileConfirmationDtos.ProfileConfirmationResponse;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/internal/profile")
public class ProfileConfirmationController {
	private final ProfileConfirmationUseCase useCase;

	public ProfileConfirmationController(ProfileConfirmationUseCase useCase) {
		this.useCase = useCase;
	}

	@PostMapping("/confirmations")
	public ResponseEntity<ProfileConfirmationResponse> confirmProfileData(
			@RequestHeader(name = "Idempotency-Key", required = false) String idempotencyKey,
			@Valid @RequestBody ProfileConfirmationRequest request
	) {
		List<ProposalItem> proposals = request.proposals().stream()
				.map(p -> new ProposalItem(
						p.proposalId(),
						p.entity(),
						p.attribute(),
						p.value(),
						p.dataType(),
						p.evidence(),
						p.confirmedAt()
				))
				.toList();

		ConfirmationResult result = useCase.applyConfirmations(new ApplyConfirmationsCommand(
				request.userId(),
				request.conversationId(),
				request.schemaVersion(),
				request.adapterVersion(),
				idempotencyKey,
				proposals
		));

		return ResponseEntity.ok(new ProfileConfirmationResponse(
				result.userId(),
				result.conversationId(),
				result.appliedCount(),
				result.appliedEntities(),
				result.appliedAt()
		));
	}
}

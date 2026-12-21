package com.riwi.evolvia.application.service;

public final class ProfileExceptions {
	private ProfileExceptions() {
	}

	public static class NotFoundException extends RuntimeException {
		public NotFoundException(String message) {
			super(message);
		}
	}

	public static class ForbiddenException extends RuntimeException {
		public ForbiddenException(String message) {
			super(message);
		}
	}
}


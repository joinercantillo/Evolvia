package com.riwi.evolvia.application.service;

public final class DomainExceptions {
	private DomainExceptions() {
	}

	public static class BadRequestException extends RuntimeException {
		public BadRequestException(String message) {
			super(message);
		}
	}

	public static class ForbiddenException extends RuntimeException {
		private final String errorCode;

		public ForbiddenException(String message) {
			this(message, null);
		}

		public ForbiddenException(String message, String errorCode) {
			super(message);
			this.errorCode = errorCode;
		}

		public String errorCode() {
			return errorCode;
		}
	}

	public static class NotFoundException extends RuntimeException {
		public NotFoundException(String message) {
			super(message);
		}
	}

	public static class ConflictException extends RuntimeException {
		private final String errorCode;

		public ConflictException(String message) {
			this(message, null);
		}

		public ConflictException(String message, String errorCode) {
			super(message);
			this.errorCode = errorCode;
		}

		public String errorCode() {
			return errorCode;
		}
	}

	public static class UnprocessableEntityException extends RuntimeException {
		private final String errorCode;

		public UnprocessableEntityException(String message, String errorCode) {
			super(message);
			this.errorCode = errorCode;
		}

		public String errorCode() {
			return errorCode;
		}
	}
}

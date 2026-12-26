package com.riwi.evolvia.infrastructure.web;

import com.riwi.evolvia.application.service.AuthExceptions.BadRequestException;
import com.riwi.evolvia.application.service.AuthExceptions.ConflictException;
import com.riwi.evolvia.application.service.AuthExceptions.UnauthorizedException;
import com.riwi.evolvia.application.service.DomainExceptions;
import com.riwi.evolvia.application.service.ProfileExceptions.ForbiddenException;
import com.riwi.evolvia.application.service.ProfileExceptions.NotFoundException;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingRequestHeaderException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

@RestControllerAdvice
public class RestExceptionHandler {
	private static final Logger LOGGER = LoggerFactory.getLogger(RestExceptionHandler.class);

	@ExceptionHandler(BadRequestException.class)
	public ResponseEntity<Map<String, Object>> badRequest(BadRequestException exception) {
		return response(HttpStatus.BAD_REQUEST, exception.getMessage());
	}

	@ExceptionHandler(ConflictException.class)
	public ResponseEntity<Map<String, Object>> conflict(ConflictException exception) {
		return response(HttpStatus.CONFLICT, exception.getMessage());
	}

	@ExceptionHandler(UnauthorizedException.class)
	public ResponseEntity<Map<String, Object>> unauthorized(UnauthorizedException exception) {
		return response(HttpStatus.UNAUTHORIZED, exception.getMessage());
	}

	@ExceptionHandler(ForbiddenException.class)
	public ResponseEntity<Map<String, Object>> forbidden(ForbiddenException exception) {
		return response(HttpStatus.FORBIDDEN, exception.getMessage());
	}

	@ExceptionHandler(NotFoundException.class)
	public ResponseEntity<Map<String, Object>> notFound(NotFoundException exception) {
		return response(HttpStatus.NOT_FOUND, exception.getMessage());
	}

	@ExceptionHandler(DomainExceptions.BadRequestException.class)
	public ResponseEntity<Map<String, Object>> domainBadRequest(DomainExceptions.BadRequestException exception) {
		return response(HttpStatus.BAD_REQUEST, exception.getMessage());
	}

	@ExceptionHandler(DomainExceptions.ForbiddenException.class)
	public ResponseEntity<Map<String, Object>> domainForbidden(DomainExceptions.ForbiddenException exception) {
		return response(HttpStatus.FORBIDDEN, exception.getMessage(), exception.errorCode());
	}

	@ExceptionHandler(DomainExceptions.NotFoundException.class)
	public ResponseEntity<Map<String, Object>> domainNotFound(DomainExceptions.NotFoundException exception) {
		return response(HttpStatus.NOT_FOUND, exception.getMessage());
	}

	@ExceptionHandler(DomainExceptions.ConflictException.class)
	public ResponseEntity<Map<String, Object>> domainConflict(DomainExceptions.ConflictException exception) {
		return response(HttpStatus.CONFLICT, exception.getMessage(), exception.errorCode());
	}

	@ExceptionHandler(DomainExceptions.UnprocessableEntityException.class)
	public ResponseEntity<Map<String, Object>> domainUnprocessable(
			DomainExceptions.UnprocessableEntityException exception
	) {
		return response(HttpStatus.UNPROCESSABLE_CONTENT, exception.getMessage(), exception.errorCode());
	}

	@ExceptionHandler({
			MethodArgumentNotValidException.class,
			MissingRequestHeaderException.class,
			MethodArgumentTypeMismatchException.class
	})
	public ResponseEntity<Map<String, Object>> validation(Exception exception) {
		return response(HttpStatus.BAD_REQUEST, "Solicitud inválida");
	}

	@ExceptionHandler(HttpMessageNotReadableException.class)
	public ResponseEntity<Map<String, Object>> unreadableMessage(HttpMessageNotReadableException exception) {
		return response(HttpStatus.BAD_REQUEST, "Solicitud inválida");
	}

	@ExceptionHandler(NoResourceFoundException.class)
	public ResponseEntity<Map<String, Object>> noResourceFound(NoResourceFoundException exception) {
		return response(HttpStatus.NOT_FOUND, "Recurso no encontrado");
	}

	@ExceptionHandler(HttpRequestMethodNotSupportedException.class)
	public ResponseEntity<Map<String, Object>> methodNotSupported(HttpRequestMethodNotSupportedException exception) {
		return response(HttpStatus.METHOD_NOT_ALLOWED, "Método no permitido");
	}

	@ExceptionHandler(HttpMediaTypeNotSupportedException.class)
	public ResponseEntity<Map<String, Object>> mediaTypeNotSupported(HttpMediaTypeNotSupportedException exception) {
		return response(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Tipo de contenido no soportado");
	}

	@ExceptionHandler(DataIntegrityViolationException.class)
	public ResponseEntity<Map<String, Object>> dataIntegrity(DataIntegrityViolationException exception) {
		return response(HttpStatus.CONFLICT, "El email ya está registrado");
	}

	@ExceptionHandler(Exception.class)
	public ResponseEntity<Map<String, Object>> internalError(Exception exception) {
		LOGGER.error("Excepción no controlada de tipo {}", exception.getClass().getName(), exception);
		return response(HttpStatus.INTERNAL_SERVER_ERROR, "Error interno");
	}

	private ResponseEntity<Map<String, Object>> response(HttpStatus status, String message) {
		return response(status, message, null);
	}

	private ResponseEntity<Map<String, Object>> response(HttpStatus status, String message, String errorCode) {
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("status", status.value());
		body.put("message", message);
		if (errorCode != null && !errorCode.isBlank()) {
			body.put("errorCode", errorCode);
		}
		body.put("timestamp", Instant.now().toString());
		return ResponseEntity.status(status).body(body);
	}
}

package com.riwi.evolvia;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.riwi.evolvia.application.ports.input.AnthropometryUseCases.ActorContext;
import com.riwi.evolvia.application.ports.input.AnthropometryUseCases.CreateMeasurementCommand;
import com.riwi.evolvia.application.ports.input.AnthropometryUseCases.LatestMeasurementResult;
import com.riwi.evolvia.application.ports.input.AnthropometryUseCases.MeasurementHistoryResult;
import com.riwi.evolvia.application.ports.input.AnthropometryUseCases.MeasurementWithProgress;
import com.riwi.evolvia.application.ports.input.AnthropometryUseCases.ProgressHistoryResult;
import com.riwi.evolvia.application.ports.output.AnthropometricMeasurementRepositoryPort;
import com.riwi.evolvia.application.ports.output.ProgressRecordRepositoryPort;
import com.riwi.evolvia.application.ports.output.UserRepositoryPort;
import com.riwi.evolvia.application.service.AnthropometryService;
import com.riwi.evolvia.application.service.DomainExceptions.BadRequestException;
import com.riwi.evolvia.application.service.DomainExceptions.ForbiddenException;
import com.riwi.evolvia.application.service.DomainExceptions.NotFoundException;
import com.riwi.evolvia.domain.AnthropometricMeasurement;
import com.riwi.evolvia.domain.ProgressIndicator;
import com.riwi.evolvia.domain.ProgressRecord;
import com.riwi.evolvia.domain.User;
import com.riwi.evolvia.domain.UserRole;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class AnthropometryServiceTest {
	private AnthropometricMeasurementRepositoryPort measurementRepository;
	private ProgressRecordRepositoryPort progressRepository;
	private UserRepositoryPort userRepository;
	private AnthropometryService service;

	private User athleteUser;

	@BeforeEach
	void setUp() {
		measurementRepository = mock(AnthropometricMeasurementRepositoryPort.class);
		progressRepository = mock(ProgressRecordRepositoryPort.class);
		userRepository = mock(UserRepositoryPort.class);
		service = new AnthropometryService(measurementRepository, progressRepository, userRepository);

		athleteUser = new User(
				1,
				"Atleta Test",
				"atleta@evolvia.test",
				"hash",
				UserRole.ATLETA,
				true,
				LocalDate.of(1998, 5, 10),
				"Femenino",
				LocalDate.now()
		);
		when(userRepository.findById(1)).thenReturn(Optional.of(athleteUser));
	}

	@Test
	void createMeasurementPersistsAllNonNullIndicatorsAndWaistToHipRatio() {
		LocalDate date = LocalDate.now().minusDays(1);
		when(measurementRepository.save(any())).thenAnswer(inv -> {
			AnthropometricMeasurement m = inv.getArgument(0);
			return new AnthropometricMeasurement(
					42, m.userId(), m.date(), m.weightKg(),
					m.bodyFatPercentage(), m.waistCircumferenceCm(), m.hipCircumferenceCm()
			);
		});
		when(progressRepository.saveAll(anyList())).thenAnswer(inv -> inv.getArgument(0));

		MeasurementWithProgress result = service.createMeasurement(
				new ActorContext(1, UserRole.ATLETA),
				1,
				new CreateMeasurementCommand(date, 74.5, 16.8, 81.2, 96.5)
		);

		assertThat(result.measurement().id()).isEqualTo(42);
		assertThat(result.measurement().waistToHipRatio()).isEqualTo(0.84);
		assertThat(result.progressRecords()).hasSize(5);
		assertThat(result.progressRecords())
				.extracting(ProgressRecord::indicator)
				.containsExactly(
						"peso_kg",
						"porcentaje_grasa",
						"circunferencia_cintura_cm",
						"circunferencia_cadera_cm",
						"relacion_cintura_cadera"
				);
		assertThat(result.progressRecords()).allMatch(r -> Integer.valueOf(42).equals(r.measurementId()));
	}

	@Test
	void createMeasurementDistinguishesNullFromZeroAndSkipsNullProgressRecords() {
		LocalDate date = LocalDate.now();
		when(measurementRepository.save(any())).thenAnswer(inv -> {
			AnthropometricMeasurement m = inv.getArgument(0);
			return new AnthropometricMeasurement(
					43, m.userId(), m.date(), m.weightKg(),
					m.bodyFatPercentage(), m.waistCircumferenceCm(), m.hipCircumferenceCm()
			);
		});
		when(progressRepository.saveAll(anyList())).thenAnswer(inv -> inv.getArgument(0));

		MeasurementWithProgress result = service.createMeasurement(
				new ActorContext(1, UserRole.ATLETA),
				1,
				new CreateMeasurementCommand(date, null, 0.0, null, null)
		);

		assertThat(result.measurement().weightKg()).isNull();
		assertThat(result.measurement().bodyFatPercentage()).isEqualTo(0.0);
		assertThat(result.measurement().waistCircumferenceCm()).isNull();
		assertThat(result.measurement().hipCircumferenceCm()).isNull();
		assertThat(result.measurement().waistToHipRatio()).isNull();
		assertThat(result.progressRecords()).hasSize(1);
		assertThat(result.progressRecords().get(0).indicator()).isEqualTo("porcentaje_grasa");
		assertThat(result.progressRecords().get(0).value()).isEqualTo(0.0);
	}

	@Test
	void createMeasurementRejectsInvalidInputs() {
		ActorContext actor = new ActorContext(1, UserRole.ATLETA);

		assertThatThrownBy(() -> service.createMeasurement(null, 1, null))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.createMeasurement(actor, 0, null))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.createMeasurement(actor, 1, null))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.createMeasurement(
				actor, 1, new CreateMeasurementCommand(null, 70.0, null, null, null)))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.createMeasurement(
				actor, 1, new CreateMeasurementCommand(LocalDate.now().plusDays(1), 70.0, null, null, null)))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.createMeasurement(
				actor, 1, new CreateMeasurementCommand(LocalDate.now(), null, null, null, null)))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.createMeasurement(
				actor, 1, new CreateMeasurementCommand(LocalDate.now(), 5.0, null, null, null)))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.createMeasurement(
				actor, 1, new CreateMeasurementCommand(LocalDate.now(), Double.NaN, null, null, null)))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.createMeasurement(
				actor, 1, new CreateMeasurementCommand(LocalDate.now(), null, 105.0, null, null)))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.createMeasurement(
				actor, 1, new CreateMeasurementCommand(LocalDate.now(), null, null, 10.0, null)))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.createMeasurement(
				actor, 1, new CreateMeasurementCommand(LocalDate.now(), null, null, null, 350.0)))
				.isInstanceOf(BadRequestException.class);

		verify(measurementRepository, never()).save(any());
	}

	@Test
	void enforcesRoleAndOwnershipRules() {
		LocalDate today = LocalDate.now();
		CreateMeasurementCommand cmd = new CreateMeasurementCommand(today, 70.0, null, null, null);

		// Atleta 2 no puede crear ni leer mediciones de Atleta 1
		ActorContext otherAthlete = new ActorContext(2, UserRole.ATLETA);
		assertThatThrownBy(() -> service.createMeasurement(otherAthlete, 1, cmd))
				.isInstanceOf(ForbiddenException.class);
		assertThatThrownBy(() -> service.listMeasurements(otherAthlete, 1, null, null))
				.isInstanceOf(ForbiddenException.class);
		assertThatThrownBy(() -> service.getLatestMeasurement(otherAthlete, 1))
				.isInstanceOf(ForbiddenException.class);
		assertThatThrownBy(() -> service.listProgress(otherAthlete, 1, null, null, null))
				.isInstanceOf(ForbiddenException.class);

		// Entrenador no puede escribir, pero sí puede leer
		ActorContext coach = new ActorContext(9, UserRole.ENTRENADOR);
		assertThatThrownBy(() -> service.createMeasurement(coach, 1, cmd))
				.isInstanceOf(ForbiddenException.class);
		when(measurementRepository.findByUserIdAndDateRange(1, null, null)).thenReturn(List.of());
		MeasurementHistoryResult history = service.listMeasurements(coach, 1, null, null);
		assertThat(history.items()).isEmpty();

		// Admin puede leer y escribir sobre usuario existente; si no existe responde 404
		ActorContext admin = new ActorContext(99, UserRole.ADMIN);
		when(userRepository.findById(777)).thenReturn(Optional.empty());
		assertThatThrownBy(() -> service.listMeasurements(admin, 777, null, null))
				.isInstanceOf(NotFoundException.class);
	}

	@Test
	void listAndLatestAndProgressHandleFiltersAndEmptyState() {
		ActorContext athlete = new ActorContext(1, UserRole.ATLETA);
		LocalDate from = LocalDate.now().minusDays(10);
		LocalDate to = LocalDate.now();

		assertThatThrownBy(() -> service.listMeasurements(athlete, 1, to, from))
				.isInstanceOf(BadRequestException.class);

		when(measurementRepository.findLatestByUserId(1)).thenReturn(Optional.empty());
		LatestMeasurementResult emptyLatest = service.getLatestMeasurement(athlete, 1);
		assertThat(emptyLatest.latest()).isNull();

		AnthropometricMeasurement m = new AnthropometricMeasurement(10, 1, to, 72.0, null, null, null);
		ProgressRecord pr = new ProgressRecord(100, 1, 10, to, "peso_kg", 72.0);
		when(measurementRepository.findLatestByUserId(1)).thenReturn(Optional.of(m));
		when(progressRepository.findByMeasurementId(10)).thenReturn(List.of(pr));
		LatestMeasurementResult populatedLatest = service.getLatestMeasurement(athlete, 1);
		assertThat(populatedLatest.latest()).isNotNull();
		assertThat(populatedLatest.latest().progressRecords()).hasSize(1);

		assertThatThrownBy(() -> service.listProgress(athlete, 1, from, to, "pecho_cm"))
				.isInstanceOf(BadRequestException.class);

		when(progressRepository.findByUserIdFiltered(1, from, to, "peso_kg")).thenReturn(List.of(pr));
		ProgressHistoryResult progress = service.listProgress(athlete, 1, from, to, "PESO_KG");
		assertThat(progress.indicator()).isEqualTo("peso_kg");
		assertThat(progress.items()).hasSize(1);

		assertThat(ProgressIndicator.tryParse(null)).isEmpty();
		assertThat(ProgressIndicator.tryParse("  ")).isEmpty();
	}
}

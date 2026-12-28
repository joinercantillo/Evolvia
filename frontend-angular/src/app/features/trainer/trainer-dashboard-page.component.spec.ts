import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { DashboardApiService } from '../../core/services/dashboard-api.service';
import { ExercisesApiService } from '../../core/services/exercises-api.service';
import { LimitationsApiService } from '../../core/services/limitations-api.service';
import { RecommendationsApiService } from '../../core/services/recommendations-api.service';
import { TrainerDashboardPageComponent } from './trainer-dashboard-page.component';

describe('TrainerDashboardPageComponent', () => {
  const dashboardMock = { getTrainerDashboard: vi.fn() };
  const recommendationsMock = { list: vi.fn(), decide: vi.fn() };
  const limitationsMock = { listContraindications: vi.fn() };
  const exercisesMock = { listExercises: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    dashboardMock.getTrainerDashboard.mockReturnValue(
      of({
        role: 'ENTRENADOR',
        userId: '2',
        contraindicationsCount: 1,
        catalogExercisesCount: 12,
        pendingValidationsCount: 0,
        availableModules: [],
        partialFailures: [],
        generatedAt: 't',
      }),
    );
    recommendationsMock.list.mockReturnValue(of({ items: [], total: 0 }));
    limitationsMock.listContraindications.mockReturnValue(of({ items: [] }));
    exercisesMock.listExercises.mockReturnValue(of({ items: [] }));

    await TestBed.configureTestingModule({
      imports: [TrainerDashboardPageComponent],
      providers: [
        provideRouter([]),
        { provide: DashboardApiService, useValue: dashboardMock },
        { provide: RecommendationsApiService, useValue: recommendationsMock },
        { provide: LimitationsApiService, useValue: limitationsMock },
        { provide: ExercisesApiService, useValue: exercisesMock },
      ],
    }).compileComponents();
  });

  it('muestra bandeja vacía real sin datos falsos y permite cambiar a subpanel de reglas y alertas', () => {
    const fixture = TestBed.createComponent(TrainerDashboardPageComponent);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Sin recomendaciones pendientes');

    fixture.componentInstance.selectTab('reglas');
    fixture.detectChanges();
    expect(limitationsMock.listContraindications).toHaveBeenCalled();
    expect(exercisesMock.listExercises).toHaveBeenCalled();

    fixture.componentInstance.selectTab('alertas');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No hay alertas activas');
  });
});

import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AiAssistantApiService } from '../../core/services/ai-assistant-api.service';
import { DashboardApiService } from '../../core/services/dashboard-api.service';
import { LimitationsApiService } from '../../core/services/limitations-api.service';
import { ProgramsApiService } from '../../core/services/programs-api.service';
import { RecommendationsApiService } from '../../core/services/recommendations-api.service';
import { AthleteDashboardPageComponent } from './athlete-dashboard-page.component';

describe('AthleteDashboardPageComponent', () => {
  const dashboardMock = { getAthleteDashboard: vi.fn() };
  const programsMock = { listPrograms: vi.fn(), getProgram: vi.fn() };
  const recommendationsMock = { list: vi.fn() };
  const limitationsMock = { listLimitations: vi.fn(), getSafeExercises: vi.fn() };
  const aiMock = { createConversation: vi.fn(), sendMessage: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    dashboardMock.getAthleteDashboard.mockReturnValue(
      of({
        role: 'ATLETA',
        userId: '1',
        displayName: 'Atleta Demo',
        onboardingCompleted: true,
        bmi: 24.5,
        activeObjectivesCount: 1,
        activeLimitationsCount: 0,
        programsCount: 0,
        activeProgramsCount: 0,
        pendingRecommendationsCount: 0,
        latestWeightKg: 75,
        latestMeasurementDate: '2026-04-01',
        partialFailures: [],
        generatedAt: 't',
      }),
    );
    programsMock.listPrograms.mockReturnValue(of({ items: [] }));
    recommendationsMock.list.mockReturnValue(of({ items: [], total: 0 }));
    limitationsMock.listLimitations.mockReturnValue(of({ items: [] }));
    limitationsMock.getSafeExercises.mockReturnValue(
      of({ rulesVersion: '1.0.0', allowedExercises: [], blockedExercises: [] }),
    );

    await TestBed.configureTestingModule({
      imports: [AthleteDashboardPageComponent],
      providers: [
        provideRouter([]),
        { provide: DashboardApiService, useValue: dashboardMock },
        { provide: ProgramsApiService, useValue: programsMock },
        { provide: RecommendationsApiService, useValue: recommendationsMock },
        { provide: LimitationsApiService, useValue: limitationsMock },
        { provide: AiAssistantApiService, useValue: aiMock },
      ],
    }).compileComponents();
  });

  it('cambia entre subpaneles internos sin duplicar botón de reportar dolor', () => {
    const fixture = TestBed.createComponent(AthleteDashboardPageComponent);
    fixture.detectChanges();
    const html = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(html).toContain('Atleta Demo');
    expect(html).not.toContain('Reportar dolor / emergencia');

    fixture.componentInstance.selectTab('plan');
    fixture.detectChanges();
    expect(programsMock.listPrograms).toHaveBeenCalled();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Sin programa de entrenamiento registrado');

    fixture.componentInstance.selectTab('seguridad');
    fixture.detectChanges();
    expect(limitationsMock.getSafeExercises).toHaveBeenCalled();
  });
});

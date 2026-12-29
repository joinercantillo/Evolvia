import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthApiService } from '../../core/services/auth-api.service';
import { RecommendationsApiService } from '../../core/services/recommendations-api.service';
import { RecommendationsPageComponent } from './recommendations-page.component';

describe('RecommendationsPageComponent', () => {
  const apiMock = {
    list: vi.fn(),
    generate: vi.fn(),
    decide: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    apiMock.list.mockReturnValue(
      of({
        items: [
          {
            id: 10,
            programName: 'Plan Bajo Impacto',
            weeksCount: 4,
            validationStatus: 'PENDIENTE_VALIDACION',
            requiresTrainerApproval: true,
            generatedAt: '2026-04-01T10:00:00Z',
          },
        ],
        total: 1,
      }),
    );

    await TestBed.configureTestingModule({
      imports: [RecommendationsPageComponent],
      providers: [
        provideRouter([]),
        { provide: RecommendationsApiService, useValue: apiMock },
        {
          provide: AuthApiService,
          useValue: {
            hasAnyRole: (roles: string[]) => roles.includes('ENTRENADOR'),
            getUserRole: () => 'ENTRENADOR',
          },
        },
      ],
    }).compileComponents();
  });

  it('lista recomendaciones y permite a entrenador aprobar propuestas con limitación', () => {
    apiMock.decide.mockReturnValue(
      of({ id: 10, decision: 'APROBADA', validationStatus: 'APROBADA', generatedAt: 't', disclaimer: 'd' }),
    );
    const fixture = TestBed.createComponent(RecommendationsPageComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const item = component.recommendations()[0];
    expect(component.canApprove(item)).toBe(true);

    component.decisionReason = 'Adecuado para rodilla';
    component.decide(item, 'APROBADA');
    expect(apiMock.decide).toHaveBeenCalledWith(10, {
      decision: 'APROBADA',
      reason: 'Adecuado para rodilla',
    });
  });

  it('genera una nueva propuesta IA y muestra IA Insights', () => {
    apiMock.generate.mockReturnValue(
      of({
        programId: 12,
        validationStatus: 'PENDIENTE_VALIDACION',
        requiresTrainerApproval: false,
        rulesVersion: '1.0.0',
        generatedAt: 't',
        aiMetadata: { provider: 'gemini', model: 'gemini-2.5-flash', schemaVersion: '1.0.0' },
        aiWarning: 'Aviso IA',
        disclaimer: 'd',
        proposal: {
          programName: 'Plan Fuerza Base',
          weeksCount: 4,
          confidence: 0.88,
          rationale: 'Ejercicios seguros de bajo impacto',
          weeks: [],
        },
      }),
    );

    const fixture = TestBed.createComponent(RecommendationsPageComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.generate();
    expect(component.latestGenerated()?.proposal.programName).toBe('Plan Fuerza Base');
  });
});

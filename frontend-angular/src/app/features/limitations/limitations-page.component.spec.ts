import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthApiService } from '../../core/services/auth-api.service';
import { ExercisesApiService } from '../../core/services/exercises-api.service';
import { LimitationsApiService } from '../../core/services/limitations-api.service';
import { LimitationsPageComponent } from './limitations-page.component';

describe('LimitationsPageComponent', () => {
  const apiMock = {
    listLimitations: vi.fn(),
    getSafeExercises: vi.fn(),
    createLimitation: vi.fn(),
    updateLimitation: vi.fn(),
    listContraindications: vi.fn(),
    createContraindication: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    apiMock.listLimitations.mockReturnValue(
      of({
        userId: 1,
        disclaimer: 'Información autodeclarada',
        items: [
          {
            id: 1,
            userId: 1,
            bodyZone: 'rodilla izquierda',
            description: 'Molestia leve',
            severity: 'LEVE',
            status: 'ACTIVA',
            reportDate: '2026-04-01',
            updatedAt: '2026-04-01T10:00:00Z',
          },
        ],
      }),
    );
    apiMock.getSafeExercises.mockReturnValue(
      of({
        userId: 1,
        rulesVersion: '1.0.0',
        evaluatedAt: '2026-04-01T10:00:00Z',
        disclaimer: 'Información autodeclarada',
        activeLimitationsCount: 1,
        allowedExercises: [{ exerciseId: 1, name: 'Puente de glúteo', muscleGroup: 'gluteos', difficultyLevel: 'PRINCIPIANTE' }],
        blockedExercises: [
          {
            exerciseId: 2,
            name: 'Sentadilla con salto',
            muscleGroup: 'piernas',
            difficultyLevel: 'AVANZADO',
            reasons: [{ code: 'EXPLICIT_CONTRAINDICATION', limitationId: 1, message: 'Alto impacto' }],
          },
        ],
      }),
    );
    apiMock.listContraindications.mockReturnValue(of({ items: [] }));

    await TestBed.configureTestingModule({
      imports: [LimitationsPageComponent],
      providers: [
        provideRouter([]),
        { provide: LimitationsApiService, useValue: apiMock },
        { provide: ExercisesApiService, useValue: { listExercises: vi.fn().mockReturnValue(of({ items: [] })) } },
        { provide: AuthApiService, useValue: { hasAnyRole: (roles: string[]) => roles.includes('ATLETA') } },
      ],
    }).compileComponents();
  });

  it('carga limitaciones activas y allowlist determinista al iniciar', () => {
    const fixture = TestBed.createComponent(LimitationsPageComponent);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('rodilla izquierda');
    expect(text).toContain('Puente de glúteo');
    expect(text).toContain('Sentadilla con salto');
  });

  it('registra una nueva limitación y recarga el motor', () => {
    apiMock.createLimitation.mockReturnValue(of({ id: 2, invalidatedRecommendations: 1 }));
    const fixture = TestBed.createComponent(LimitationsPageComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.selectZone('zona lumbar');
    component.createLimitation();

    expect(apiMock.createLimitation).toHaveBeenCalledWith(
      expect.objectContaining({ bodyZone: 'zona lumbar', severity: 'MODERADA' }),
    );
    expect(component.feedback()).toContain('Se actualizaron 1 plan(es)');
  });
});

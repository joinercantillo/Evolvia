import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ExerciseCatalogPage, ExerciseDetail } from '../../core/models/exercise.models';
import { ExercisesApiService } from '../../core/services/exercises-api.service';
import { ExerciseCatalogPageComponent } from './exercise-catalog-page.component';

const MOCK_PAGE: ExerciseCatalogPage = {
  userId: 1,
  rulesVersion: '1.0.0',
  evaluatedAt: '2026-03-01T15:35:00Z',
  disclaimer: 'La información registrada es autodeclarada y no constituye diagnóstico ni tratamiento médico.',
  activeLimitationsCount: 1,
  page: 0,
  size: 6,
  totalElements: 3,
  totalPages: 2,
  facets: {
    muscleGroups: ['gluteos', 'pecho', 'piernas'],
    difficultyLevels: ['PRINCIPIANTE', 'INTERMEDIO', 'AVANZADO'],
    equipments: ['COLCHONETA', 'SIN_EQUIPO'],
    environments: ['CASA_SIN_EQUIPO', 'CASA_CON_EQUIPO', 'GIMNASIO'],
  },
  items: [
    {
      id: 1,
      name: 'Puente de glúteo',
      muscleGroup: 'gluteos',
      difficultyLevel: 'PRINCIPIANTE',
      description: 'Ejercicio de bajo impacto.',
      correctTechnique: 'Elevar cadera manteniendo abdomen activo.',
      equipment: 'COLCHONETA',
      environment: 'CASA_SIN_EQUIPO',
      media: {
        url: '/exercises/puente-gluteo.svg',
        type: 'IMAGEN',
        altText: 'Ilustración de puente de glúteo',
        source: 'EvolvIA Biblioteca Ilustrada',
        license: 'CC BY 4.0',
      },
      eligibilityStatus: 'PERMITIDO',
      allowed: true,
      blockReasons: [],
    },
    {
      id: 2,
      name: 'Sentadilla con salto',
      muscleGroup: 'piernas',
      difficultyLevel: 'AVANZADO',
      description: 'Pliométrico de alto impacto.',
      correctTechnique: 'Aterrizar amortiguando.',
      equipment: 'SIN_EQUIPO',
      environment: 'CASA_SIN_EQUIPO',
      media: {
        url: '/exercises/sentadilla-salto.svg',
        type: 'IMAGEN',
        altText: 'Ilustración de sentadilla con salto',
        source: 'EvolvIA Biblioteca Ilustrada',
        license: 'CC BY 4.0',
      },
      eligibilityStatus: 'BLOQUEADO',
      allowed: false,
      blockReasons: [
        {
          code: 'EXPLICIT_CONTRAINDICATION',
          limitationId: 1,
          message: 'Alto impacto articular contraindicado para rodilla izquierda',
        },
      ],
    },
    {
      id: 12,
      name: 'Flexiones inclinadas en pared',
      muscleGroup: 'pecho',
      difficultyLevel: 'PRINCIPIANTE',
      description: 'Empuje suave.',
      correctTechnique: 'Apoyar palmas sobre la pared.',
      equipment: 'SIN_EQUIPO',
      environment: 'CASA_SIN_EQUIPO',
      media: {
        url: null,
        type: null,
        altText: 'Guía textual accesible de flexiones en pared.',
        source: 'EvolvIA Guía Técnica Accesible',
        license: 'CC BY 4.0',
      },
      eligibilityStatus: 'PERMITIDO',
      allowed: true,
      blockReasons: [],
    },
  ],
};

const MOCK_DETAIL: ExerciseDetail = {
  userId: 1,
  rulesVersion: '1.0.0',
  evaluatedAt: '2026-03-01T15:35:00Z',
  disclaimer: MOCK_PAGE.disclaimer,
  activeLimitationsCount: 1,
  exercise: MOCK_PAGE.items[1],
  alternativesByEnvironment: [
    {
      environment: 'CASA_SIN_EQUIPO',
      available: true,
      alternatives: [
        {
          id: 10,
          name: 'Sentadilla asistida a silla',
          muscleGroup: 'piernas',
          difficultyLevel: 'PRINCIPIANTE',
          equipment: 'SIN_EQUIPO',
          environment: 'CASA_SIN_EQUIPO',
        },
      ],
    },
    { environment: 'CASA_CON_EQUIPO', available: false, alternatives: [] },
    { environment: 'GIMNASIO', available: false, alternatives: [] },
  ],
};

describe('ExerciseCatalogPageComponent', () => {
  const apiMock = {
    listExercises: vi.fn(),
    getExerciseDetail: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    apiMock.listExercises.mockImplementation((query?: { page?: number }) =>
      of({ ...MOCK_PAGE, page: query?.page ?? 0 }),
    );
    apiMock.getExerciseDetail.mockReturnValue(of(MOCK_DETAIL));

    await TestBed.configureTestingModule({
      imports: [ExerciseCatalogPageComponent],
      providers: [{ provide: ExercisesApiService, useValue: apiMock }],
    }).compileComponents();
  });

  it('renderiza catálogo, contraindicaciones, licencias y fallback textual accesible', () => {
    const fixture = TestBed.createComponent(ExerciseCatalogPageComponent);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Catálogo de Ejercicios');
    expect(text).toContain('Puente de glúteo');
    expect(text).toContain('Sentadilla con salto');
    expect(text).toContain('Alto impacto articular contraindicado para rodilla izquierda');
    expect(text).toContain('CC BY 4.0');
    expect(text).toContain('Guía textual accesible de flexiones en pared.');
    expect(text).toContain('Alternativa textual accesible');
  });

  it('activa fallback accesible automáticamente cuando falla la carga de una imagen', () => {
    const fixture = TestBed.createComponent(ExerciseCatalogPageComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    expect(component.canRenderVisual(MOCK_PAGE.items[0])).toBe(true);
    component.markMediaBroken(1);
    fixture.detectChanges();

    expect(component.canRenderVisual(MOCK_PAGE.items[0])).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Ilustración de puente de glúteo');
  });

  it('aplica filtros, paginación y limpia filtros', () => {
    const fixture = TestBed.createComponent(ExerciseCatalogPageComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.search.set('sentadilla');
    component.muscleGroup.set('piernas');
    component.difficulty.set('AVANZADO');
    component.applyFilters();

    expect(apiMock.listExercises).toHaveBeenLastCalledWith(
      expect.objectContaining({
        q: 'sentadilla',
        muscleGroup: 'piernas',
        difficulty: 'AVANZADO',
        page: 0,
      }),
    );

    component.nextPage();
    expect(component.page()).toBe(1);
    component.previousPage();
    expect(component.page()).toBe(0);

    component.clearFilters();
    expect(component.hasActiveFilters()).toBe(false);
  });

  it('abre el modal de ficha técnica con alternativas seguras y cierra con Escape', () => {
    const fixture = TestBed.createComponent(ExerciseCatalogPageComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.openDetail(2);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(component.detailOpen()).toBe(true);
    expect(text).toContain('Alternativas seguras por entorno');
    expect(text).toContain('Sentadilla asistida a silla');
    expect(text).toContain('Sin alternativa segura disponible en este entorno');

    component.onEscapeKey();
    fixture.detectChanges();
    expect(component.detailOpen()).toBe(false);
  });

  it('bloquea búsquedas con caracteres no permitidos o longitud excesiva sin llamar al BFF', () => {
    const fixture = TestBed.createComponent(ExerciseCatalogPageComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const callsBefore = apiMock.listExercises.mock.calls.length;

    component.onSearchChange('<script>alert(1)</script>');
    component.applyFilters();
    fixture.detectChanges();

    expect(component.searchValidationError()).toContain('Usa solo letras');
    expect(apiMock.listExercises.mock.calls.length).toBe(callsBefore);

    component.onSearchChange('a'.repeat(121));
    component.applyFilters();
    fixture.detectChanges();

    expect(component.searchValidationError()).toContain('120');
    expect(apiMock.listExercises.mock.calls.length).toBe(callsBefore);

    component.onSearchChange('Puente de glúteo');
    component.applyFilters();
    fixture.detectChanges();

    expect(component.searchValidationError()).toBeNull();
    expect(apiMock.listExercises.mock.calls.length).toBe(callsBefore + 1);
  });

  it('muestra estado de error cuando falla la consulta del catálogo', () => {
    apiMock.listExercises.mockReturnValueOnce(throwError(() => new Error('BFF no disponible')));

    const fixture = TestBed.createComponent(ExerciseCatalogPageComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('BFF no disponible');
  });
});

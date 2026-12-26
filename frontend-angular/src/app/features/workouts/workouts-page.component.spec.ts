import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { WorkoutsPageComponent } from './workouts-page.component';
import { ProgramsApiService } from '../../core/services/programs-api.service';
import { ExercisesApiService } from '../../core/services/exercises-api.service';
import { ProfileApiService } from '../../core/services/profile-api.service';
import { ProgramDetail, ProgramListResponse } from '../../core/models/program.models';

describe('WorkoutsPageComponent (HU-011)', () => {
  const sampleProgram: ProgramDetail = {
    id: 101,
    userId: 1,
    trainerId: null,
    objectiveId: 20,
    name: 'Plan Fuerza Base',
    startDate: '2026-04-06',
    endDate: '2026-04-19',
    origin: 'MANUAL',
    validationStatus: 'BORRADOR',
    requiresTrainerApproval: false,
    rulesVersion: '1.0.0',
    disclaimer: 'Aviso',
    weeks: [
      {
        id: 10,
        weekNumber: 1,
        focus: 'Adaptación',
        sessions: [
          {
            id: 100,
            scheduledAt: '2026-04-06T08:00:00',
            status: 'PLANIFICADA',
            durationMin: 45,
            exercises: [
              {
                detailId: 1000,
                exerciseId: 1,
                exerciseName: 'Puente de glúteo',
                muscleGroup: 'gluteos',
                difficultyLevel: 'PRINCIPIANTE',
                equipment: 'SIN_EQUIPO',
                environment: 'CASA_SIN_EQUIPO',
                sets: 3,
                reps: 12,
                loadKg: 0,
                restSeconds: 60,
              },
            ],
          },
        ],
      },
    ],
  };

  const sampleList: ProgramListResponse = {
    userId: 1,
    rulesVersion: '1.0.0',
    activeLimitationsCount: 0,
    disclaimer: 'Aviso',
    items: [
      {
        id: 101,
        objectiveId: 20,
        name: 'Plan Fuerza Base',
        startDate: '2026-04-06',
        endDate: '2026-04-19',
        origin: 'MANUAL',
        validationStatus: 'BORRADOR',
        requiresTrainerApproval: false,
        weeksCount: 1,
        sessionsCount: 1,
      },
    ],
  };

  let programsApiMock: {
    listPrograms: ReturnType<typeof vi.fn>;
    getProgram: ReturnType<typeof vi.fn>;
    createManualProgram: ReturnType<typeof vi.fn>;
    activateProgram: ReturnType<typeof vi.fn>;
    generateAiRoutine: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    programsApiMock = {
      listPrograms: vi.fn().mockReturnValue(of(sampleList)),
      getProgram: vi.fn().mockReturnValue(of(sampleProgram)),
      createManualProgram: vi.fn().mockReturnValue(of(sampleProgram)),
      activateProgram: vi
        .fn()
        .mockReturnValue(of({ ...sampleProgram, validationStatus: 'ACTIVO' as const })),
      generateAiRoutine: vi.fn().mockReturnValue(
        of({
          programId: 101,
          validationStatus: 'PENDIENTE_VALIDACION',
          requiresTrainerApproval: true,
          rulesVersion: '1.0.0',
          generatedAt: '2026-04-01T18:00:00Z',
          aiWarning: 'La IA puede equivocarse',
        }),
      ),
    };

    const exercisesApiMock = {
      listExercises: vi.fn().mockReturnValue(
        of({
          items: [
            {
              id: 1,
              name: 'Puente de glúteo',
              muscleGroup: 'gluteos',
              difficultyLevel: 'PRINCIPIANTE',
              description: null,
              correctTechnique: null,
              equipment: 'SIN_EQUIPO',
              environment: 'CASA_SIN_EQUIPO',
              media: { url: null, type: null, altText: 'Puente', source: null, license: null },
              eligibilityStatus: 'PERMITIDO',
              allowed: true,
              blockReasons: [],
            },
          ],
        }),
      ),
    };

    const profileApiMock = {
      getProfile: vi.fn().mockReturnValue(
        of({
          objectives: [{ id: '20', type: 'GANAR_FUERZA', status: 'ACTIVO' }],
        }),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [WorkoutsPageComponent],
      providers: [
        { provide: ProgramsApiService, useValue: programsApiMock },
        { provide: ExercisesApiService, useValue: exercisesApiMock },
        { provide: ProfileApiService, useValue: profileApiMock },
      ],
    }).compileComponents();
  });

  it('loads programs and activates an eligible draft program', () => {
    const fixture = TestBed.createComponent(WorkoutsPageComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.programs()).toHaveLength(1);
    expect(component.selectedProgram()?.id).toBe(101);
    expect(component.canActivateSelected()).toBe(true);

    component.activateSelectedProgram();
    expect(programsApiMock.activateProgram).toHaveBeenCalledWith(101);
    expect(component.selectedProgram()?.validationStatus).toBe('ACTIVO');
  });

  it('disables activation when program requires trainer approval', () => {
    const fixture = TestBed.createComponent(WorkoutsPageComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.selectedProgram.set({
      ...sampleProgram,
      validationStatus: 'PENDIENTE_VALIDACION',
      requiresTrainerApproval: true,
    });
    expect(component.canActivateSelected()).toBe(false);
  });

  it('validates and creates a manual program with weeks and exercises', () => {
    const fixture = TestBed.createComponent(WorkoutsPageComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.setTab('manual');
    component.manualName = 'Plan Casa';
    component.addManualWeek();
    expect(component.manualWeeks()).toHaveLength(2);
    component.removeManualWeek(1);
    expect(component.manualWeeks()).toHaveLength(1);

    component.addExerciseToWeek(0);
    component.submitManualProgram();

    expect(programsApiMock.createManualProgram).toHaveBeenCalledTimes(1);
    expect(component.activeTab()).toBe('list');
  });

  it('generates AI routine and handles fallback error cleanly', () => {
    const fixture = TestBed.createComponent(WorkoutsPageComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.setTab('ai');
    component.onEnvironmentChange('GIMNASIO');
    component.generateWithAi();

    expect(programsApiMock.generateAiRoutine).toHaveBeenCalledTimes(1);
    expect(component.aiWarning()).toContain('IA');

    programsApiMock.generateAiRoutine.mockReturnValueOnce(throwError(() => new Error('Timeout LLM')));
    component.generateWithAi();
    expect(component.errorMessage()).toContain('Crear manual');
  });
});

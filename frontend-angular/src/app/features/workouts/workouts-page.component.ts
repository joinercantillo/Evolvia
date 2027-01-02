import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ExerciseCatalogItem, ExerciseEnvironment } from '../../core/models/exercise.models';
import { ObjectiveView } from '../../core/models/profile.models';
import {
  CreateManualProgramPayload,
  ProgramDetail,
  ProgramSummaryItem,
  ProgramValidationStatus,
} from '../../core/models/program.models';
import { ExercisesApiService } from '../../core/services/exercises-api.service';
import { ProfileApiService } from '../../core/services/profile-api.service';
import { ProgramsApiService } from '../../core/services/programs-api.service';
import { UiLabelPipe } from '../../shared/pipes/ui-label.pipe';

export type WorkoutsTab = 'list' | 'ai' | 'manual';

export interface ManualExerciseDraft {
  exerciseId: number;
  sets: number;
  reps: number;
  loadKg: number | null;
  restSeconds: number;
}

export interface ManualWeekDraft {
  weekNumber: number;
  focus: string;
  durationMin: number;
  exercises: ManualExerciseDraft[];
}

@Component({
  selector: 'app-workouts-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, UiLabelPipe],
  templateUrl: './workouts-page.component.html',
})
export class WorkoutsPageComponent implements OnInit {
  private readonly programsApi = inject(ProgramsApiService);
  private readonly exercisesApi = inject(ExercisesApiService);
  private readonly profileApi = inject(ProfileApiService);

  readonly activeTab = signal<WorkoutsTab>('list');
  readonly loading = signal(false);
  readonly submitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);
  readonly aiWarning = signal<string | null>(null);

  readonly rulesVersion = signal('1.0.0');
  readonly activeLimitationsCount = signal(0);
  readonly disclaimer = signal(
    'Las recomendaciones de entrenamiento no sustituyen valoración médica ni profesional.',
  );

  readonly programs = signal<ProgramSummaryItem[]>([]);
  readonly selectedProgram = signal<ProgramDetail | null>(null);
  readonly objectives = signal<ObjectiveView[]>([]);
  readonly selectableObjectives = computed(() => {
    const active = this.objectives().filter((o) => o.status === 'ACTIVO' || o.status === 'PAUSADO');
    return active.length > 0 ? active : this.objectives();
  });
  readonly allowedExercises = signal<ExerciseCatalogItem[]>([]);

  // Modalidad común para filtrar ejercicios compatibles
  readonly selectedEnvironment = signal<ExerciseEnvironment>('CASA_SIN_EQUIPO');

  // Formulario IA (HU-016 + HU-011)
  aiObjectiveId = 0;
  aiDaysPerWeek = 3;
  aiWeeksCount = 4;
  aiSessionDurationMin = 45;

  // Formulario Manual (HU-011)
  manualObjectiveId = 0;
  manualName = '';
  manualStartDate = new Date().toISOString().slice(0, 10);
  manualEndDate = '';
  readonly manualWeeks = signal<ManualWeekDraft[]>([
    {
      weekNumber: 1,
      focus: 'Adaptación técnica y control',
      durationMin: 45,
      exercises: [],
    },
  ]);

  readonly canActivateSelected = computed(() => {
    const p = this.selectedProgram();
    if (!p) return false;
    if (p.validationStatus === 'ACTIVO' || p.validationStatus === 'RECHAZADO') return false;
    if (p.validationStatus === 'PENDIENTE_VALIDACION' || p.requiresTrainerApproval) return false;
    return true;
  });

  readonly environments: ReadonlyArray<{ value: ExerciseEnvironment; label: string }> = [
    { value: 'CASA_SIN_EQUIPO', label: 'Casa sin equipo' },
    { value: 'CASA_CON_EQUIPO', label: 'Casa con equipo' },
    { value: 'GIMNASIO', label: 'Gimnasio' },
  ];

  ngOnInit(): void {
    this.loadInitialData();
  }

  loadInitialData(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.programsApi.listPrograms().subscribe({
      next: (res) => {
        this.programs.set(res.items);
        this.rulesVersion.set(res.rulesVersion);
        this.activeLimitationsCount.set(res.activeLimitationsCount);
        this.disclaimer.set(res.disclaimer);
        this.loading.set(false);
        if (res.items.length > 0 && !this.selectedProgram()) {
          this.selectProgram(res.items[0].id);
        }
      },
      error: (err: Error) => {
        this.errorMessage.set(err.message);
        this.loading.set(false);
      },
    });

    this.profileApi.getProfile().subscribe({
      next: (profile) => {
        this.objectives.set(profile.objectives ?? []);
        const preferred = this.selectableObjectives()[0];
        const firstId = Number(preferred?.id ?? 0);
        if (firstId > 0) {
          if (!this.aiObjectiveId) this.aiObjectiveId = firstId;
          if (!this.manualObjectiveId) this.manualObjectiveId = firstId;
        }
      },
      error: () => {
        // Perfil opcional en caso de estar en configuración inicial incompleta
      },
    });

    this.loadAllowedExercises(this.selectedEnvironment());
  }

  setTab(tab: WorkoutsTab): void {
    this.activeTab.set(tab);
    this.errorMessage.set(null);
    this.successMessage.set(null);
  }

  onEnvironmentChange(env: ExerciseEnvironment): void {
    this.selectedEnvironment.set(env);
    this.loadAllowedExercises(env);
  }

  loadAllowedExercises(env: ExerciseEnvironment): void {
    this.exercisesApi
      .listExercises({ environment: env, eligibility: 'ALLOWED', size: 50 })
      .subscribe({
        next: (page) => {
          this.allowedExercises.set(page.items);
        },
        error: () => {
          this.allowedExercises.set([]);
        },
      });
  }

  selectProgram(programId: number): void {
    this.errorMessage.set(null);
    this.programsApi.getProgram(programId).subscribe({
      next: (detail) => this.selectedProgram.set(detail),
      error: (err: Error) => this.errorMessage.set(err.message),
    });
  }

  activateSelectedProgram(): void {
    const current = this.selectedProgram();
    if (!current || !this.canActivateSelected()) return;

    this.submitting.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    this.programsApi.activateProgram(current.id).subscribe({
      next: (updated) => {
        this.selectedProgram.set(updated);
        this.successMessage.set(`Programa "${updated.name}" activado correctamente.`);
        this.submitting.set(false);
        this.refreshProgramsList();
      },
      error: (err: Error) => {
        this.errorMessage.set(err.message);
        this.submitting.set(false);
      },
    });
  }

  generateWithAi(): void {
    this.submitting.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.aiWarning.set(null);

    this.programsApi
      .generateAiRoutine({
        objectiveId: this.aiObjectiveId > 0 ? this.aiObjectiveId : undefined,
        equipmentMode: this.selectedEnvironment(),
        daysPerWeek: Number(this.aiDaysPerWeek),
        weeksCount: Number(this.aiWeeksCount),
        sessionDurationMin: Number(this.aiSessionDurationMin),
        startDate: this.manualStartDate || undefined,
      })
      .subscribe({
        next: (res) => {
          this.submitting.set(false);
          this.aiWarning.set(
            res.aiWarning ??
              'Esta propuesta fue generada con asistencia de IA y puede contener errores.',
          );
          this.successMessage.set(
            res.requiresTrainerApproval
              ? 'Rutina generada y pendiente de revisión por un entrenador certificado.'
              : 'Rutina generada. Revísala antes de activarla.',
          );
          this.activeTab.set('list');
          this.refreshProgramsList();
          if (res.programId) {
            this.selectProgram(res.programId);
          }
        },
        error: (err: Error) => {
          this.submitting.set(false);
          this.errorMessage.set(
            `${err.message} Puedes crear un programa manual en la pestaña "Crear manual".`,
          );
        },
      });
  }

  addManualWeek(): void {
    const current = this.manualWeeks();
    if (current.length >= 12) return;
    this.manualWeeks.set([
      ...current,
      {
        weekNumber: current.length + 1,
        focus: `Progresión semana ${current.length + 1}`,
        durationMin: 45,
        exercises: [],
      },
    ]);
  }

  removeManualWeek(index: number): void {
    const current = this.manualWeeks();
    if (current.length <= 1) return;
    const next = current
      .filter((_, i) => i !== index)
      .map((w, idx) => ({ ...w, weekNumber: idx + 1 }));
    this.manualWeeks.set(next);
  }

  addExerciseToWeek(weekIndex: number): void {
    const firstAllowed = this.allowedExercises()[0];
    if (!firstAllowed) return;
    const next = this.manualWeeks().map((w, idx) =>
      idx === weekIndex
        ? {
            ...w,
            exercises: [
              ...w.exercises,
              {
                exerciseId: firstAllowed.id,
                sets: 3,
                reps: 12,
                loadKg: 0,
                restSeconds: 60,
              },
            ],
          }
        : w,
    );
    this.manualWeeks.set(next);
  }

  removeExerciseFromWeek(weekIndex: number, exIndex: number): void {
    const next = this.manualWeeks().map((w, idx) =>
      idx === weekIndex
        ? { ...w, exercises: w.exercises.filter((_, i) => i !== exIndex) }
        : w,
    );
    this.manualWeeks.set(next);
  }

  submitManualProgram(): void {
    this.errorMessage.set(null);
    this.successMessage.set(null);

    if (!this.manualObjectiveId || this.manualObjectiveId <= 0) {
      this.errorMessage.set('Selecciona un objetivo antes de crear el programa.');
      return;
    }
    if (!this.manualName.trim() || this.manualName.trim().length < 3) {
      this.errorMessage.set('El nombre del programa debe tener al menos 3 caracteres.');
      return;
    }
    const weeks = this.manualWeeks();
    if (weeks.some((w) => w.exercises.length === 0)) {
      this.errorMessage.set('Agrega al menos un ejercicio permitido en cada semana.');
      return;
    }

    const payload: CreateManualProgramPayload = {
      objectiveId: Number(this.manualObjectiveId),
      name: this.manualName.trim(),
      startDate: this.manualStartDate || undefined,
      endDate: this.manualEndDate || undefined,
      rulesVersion: this.rulesVersion(),
      weeks: weeks.map((w) => ({
        weekNumber: w.weekNumber,
        focus: w.focus.trim(),
        sessions: [
          {
            dayIndex: 1,
            durationMin: Number(w.durationMin),
            exercises: w.exercises.map((e) => ({
              exerciseId: Number(e.exerciseId),
              sets: Number(e.sets),
              reps: Number(e.reps),
              loadKg: e.loadKg !== null ? Number(e.loadKg) : null,
              restSeconds: Number(e.restSeconds),
            })),
          },
        ],
      })),
    };

    this.submitting.set(true);
    this.programsApi.createManualProgram(payload).subscribe({
      next: (created) => {
        this.submitting.set(false);
        this.selectedProgram.set(created);
        this.manualName = '';
        this.successMessage.set(
          created.requiresTrainerApproval
            ? 'Programa creado y pendiente de revisión por tus limitaciones activas.'
            : 'Programa manual creado. Revísalo y actívalo cuando estés listo.',
        );
        this.activeTab.set('list');
        this.refreshProgramsList();
      },
      error: (err: Error) => {
        this.submitting.set(false);
        this.errorMessage.set(err.message);
      },
    });
  }

  statusLabel(status: ProgramValidationStatus): string {
    switch (status) {
      case 'ACTIVO':
        return 'Activo';
      case 'APROBADO':
        return 'Aprobado';
      case 'PENDIENTE_VALIDACION':
        return 'Pendiente de revisión';
      case 'RECHAZADO':
        return 'Rechazado';
      case 'ARCHIVADO':
        return 'Archivado';
      default:
        return 'Borrador';
    }
  }

  private refreshProgramsList(): void {
    this.programsApi.listPrograms().subscribe({
      next: (res) => {
        this.programs.set(res.items);
        this.activeLimitationsCount.set(res.activeLimitationsCount);
      },
      error: () => {
        // Mantener estado actual
      },
    });
  }
}

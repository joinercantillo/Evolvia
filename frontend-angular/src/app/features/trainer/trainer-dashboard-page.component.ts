import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TrainerDashboardSummary } from '../../core/models/dashboard.models';
import { ExerciseCatalogItem } from '../../core/models/exercise.models';
import { ContraindicationItem } from '../../core/models/limitations.models';
import { RecommendationSummary } from '../../core/models/recommendations.models';
import { DashboardApiService } from '../../core/services/dashboard-api.service';
import { ExercisesApiService } from '../../core/services/exercises-api.service';
import { LimitationsApiService } from '../../core/services/limitations-api.service';
import { RecommendationsApiService } from '../../core/services/recommendations-api.service';
import { FriendlyDatePipe } from '../../shared/pipes/friendly-date.pipe';
import { UiLabelPipe } from '../../shared/pipes/ui-label.pipe';
import { formatUiLabel } from '../../shared/utils/ui-labels.util';

export type TrainerPanelTab = 'validacion' | 'reglas' | 'alertas';

@Component({
  selector: 'app-trainer-dashboard-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, UiLabelPipe, FriendlyDatePipe],
  template: `
    <section class="mx-auto max-w-6xl space-y-5">
      <header class="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span
            class="inline-flex items-center gap-1.5 rounded-full border border-secondary/35 bg-secondary-container px-3 py-1 text-xs font-semibold text-secondary"
          >
            <span class="material-symbols-outlined text-sm" aria-hidden="true">clinical_notes</span>
            Portal Entrenador
          </span>
          <h1 class="mt-2 font-headline text-2xl font-bold text-on-surface sm:text-3xl">
            Supervisión y Revisión de Planes
          </h1>
          <p class="mt-1 text-xs text-on-surface-variant sm:text-sm">
            Cambia de pestaña para revisar rutinas sugeridas, consultar contraindicaciones o ver alertas.
          </p>
        </div>
      </header>

      <!-- KPIs reales del BFF -->
      @if (summary(); as data) {
        <div class="grid gap-3 sm:grid-cols-3">
          <article class="flex items-center gap-3.5 rounded-xl border border-outline-variant bg-surface-container-low p-4">
            <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-container text-primary">
              <span class="material-symbols-outlined text-xl" aria-hidden="true">fact_check</span>
            </span>
            <div>
              <p class="font-mono text-xl font-bold text-on-surface tabular-nums">{{ data.pendingValidationsCount }}</p>
              <p class="text-xs text-on-surface-variant">Validaciones pendientes</p>
            </div>
          </article>

          <article class="flex items-center gap-3.5 rounded-xl border border-outline-variant bg-surface-container-low p-4">
            <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-tertiary-container text-tertiary">
              <span class="material-symbols-outlined text-xl" aria-hidden="true">gpp_maybe</span>
            </span>
            <div>
              <p class="font-mono text-xl font-bold text-on-surface tabular-nums">{{ data.contraindicationsCount }}</p>
              <p class="text-xs text-on-surface-variant">Reglas de contraindicación</p>
            </div>
          </article>

          <article class="flex items-center gap-3.5 rounded-xl border border-outline-variant bg-surface-container-low p-4">
            <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary-container text-secondary">
              <span class="material-symbols-outlined text-xl" aria-hidden="true">fitness_center</span>
            </span>
            <div>
              <p class="font-mono text-xl font-bold text-on-surface tabular-nums">{{ data.catalogExercisesCount }}</p>
              <p class="text-xs text-on-surface-variant">Ejercicios en catálogo</p>
            </div>
          </article>
        </div>
      }

      <!-- Sub-navegación interna estilo Stitch -->
      <nav
        aria-label="Subsecciones del panel entrenador"
        class="flex flex-wrap items-center gap-1.5 rounded-xl border border-outline-variant bg-surface-container-low p-1.5"
      >
        @for (tab of tabs; track tab.id) {
          <button
            type="button"
            (click)="selectTab(tab.id)"
            [attr.aria-pressed]="activeTab() === tab.id"
            [class]="
              activeTab() === tab.id
                ? 'inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-bold text-on-primary transition'
                : 'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-on-surface-variant transition hover:bg-surface-container hover:text-on-surface'
            "
          >
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">{{ tab.icon }}</span>
            <span>{{ tab.label }}</span>
          </button>
        }
      </nav>

      @if (error()) {
        <div class="rounded-2xl border border-error/40 bg-error-container p-4 text-sm text-on-error-container">
          {{ error() }}
        </div>
      }

      @if (feedback()) {
        <div class="rounded-2xl border border-primary/40 bg-primary-container p-3.5 text-sm text-primary">
          {{ feedback() }}
        </div>
      }

      <!-- SUBPANEL 1: BANDEJA DE VALIDACIÓN CLÍNICA (vista dividida adaptada de Trainer 1 en Stitch) -->
      @if (activeTab() === 'validacion') {
        <div class="grid gap-4 lg:grid-cols-12">
          <!-- Columna 1: Cola real de recomendaciones -->
          <section class="rounded-2xl border border-outline-variant bg-surface-container-low p-4 lg:col-span-5 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <h2 class="text-sm font-bold text-on-surface">
                Casos en bandeja ({{ recommendations().length }})
              </h2>
              <button
                type="button"
                (click)="loadRecommendations()"
                class="rounded-lg border border-outline-variant px-2.5 py-1 text-[11px] font-semibold text-on-surface-variant hover:bg-surface-container"
              >
                Actualizar
              </button>
            </div>

            @if (recommendations().length === 0) {
              <p class="rounded-xl border border-dashed border-outline-variant bg-surface p-4 text-xs text-on-surface-variant">
                Sin recomendaciones pendientes de revisión clínica. Cuando la IA genere una propuesta que requiera validación, aparecerá aquí.
              </p>
            } @else {
              <div class="space-y-2">
                @for (item of recommendations(); track item.id) {
                  <button
                    type="button"
                    (click)="selectedRecommendationId.set(item.id)"
                    [class]="
                      selectedRecommendation()?.id === item.id
                        ? 'flex w-full items-center justify-between gap-3 rounded-xl border border-primary/50 bg-primary-container p-3 text-left transition'
                        : 'flex w-full items-center justify-between gap-3 rounded-xl border border-outline-variant bg-surface p-3 text-left transition hover:bg-surface-container'
                    "
                  >
                    <div class="min-w-0">
                      <p class="truncate text-xs font-bold text-on-surface">
                        {{ item.programName || 'Plan sugerido' }}
                      </p>
                      <p class="mt-0.5 text-[11px] text-on-surface-variant">
                        {{ item.weeksCount }} {{ item.weeksCount === 1 ? 'semana' : 'semanas' }} · {{ item.generatedAt | friendlyDate:false }}
                      </p>
                    </div>
                    <span class="shrink-0 rounded bg-tertiary-container px-2 py-0.5 text-[10px] font-bold text-tertiary">
                      {{ item.validationStatus | uiLabel:'status' }}
                    </span>
                  </button>
                }
              </div>
            }
          </section>

          <!-- Columna 2: Auditoría y decisión del caso seleccionado -->
          <section class="rounded-2xl border border-primary/35 bg-surface-container-low p-5 lg:col-span-7 space-y-4">
            <div class="flex items-center justify-between gap-2">
              <h2 class="text-sm font-bold text-primary">Auditoría de propuesta seleccionada</h2>
              <a routerLink="/recomendaciones" class="text-xs font-semibold text-on-surface-variant hover:text-primary">
                Abrir vista completa →
              </a>
            </div>

            @if (selectedRecommendation(); as rec) {
              <div class="space-y-3 rounded-xl border border-outline-variant bg-surface p-4 text-xs">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <p class="text-sm font-bold text-on-surface">{{ rec.programName || 'Plan sugerido' }}</p>
                  <span class="rounded-full border border-outline-variant px-2.5 py-0.5 text-[11px] font-semibold text-secondary">
                    {{ rec.validationStatus | uiLabel:'status' }}
                  </span>
                </div>
                <p class="text-on-surface-variant">
                  Creada: <span class="text-on-surface">{{ rec.generatedAt | friendlyDate }}</span> ·
                  Duración: <span class="text-on-surface">{{ rec.weeksCount }} {{ rec.weeksCount === 1 ? 'semana' : 'semanas' }}</span>
                </p>
                <p class="text-on-surface-variant">
                  Requiere validación humana:
                  <strong class="text-on-surface">{{ rec.requiresTrainerApproval ? 'Sí' : 'No' }}</strong>
                </p>

                <div>
                  <label for="trainer-decision-note" class="block text-xs font-semibold text-on-surface-variant">
                    Nota clínica de decisión
                  </label>
                  <input
                    id="trainer-decision-note"
                    type="text"
                    [(ngModel)]="decisionReason"
                    placeholder="Motivo clínico de aprobación o rechazo..."
                    class="mt-1.5 w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-xs text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>

                @if (rec.validationStatus === 'PENDIENTE_VALIDACION') {
                  <div class="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      [disabled]="deciding()"
                      (click)="decide(rec, 'APROBADA')"
                      class="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-on-primary transition hover:brightness-110 disabled:opacity-50"
                    >
                      Aprobar propuesta
                    </button>
                    <button
                      type="button"
                      [disabled]="deciding()"
                      (click)="decide(rec, 'RECHAZADA')"
                      class="rounded-lg border border-error/45 px-4 py-2 text-xs font-semibold text-error hover:bg-error-container disabled:opacity-50"
                    >
                      Rechazar propuesta
                    </button>
                  </div>
                }
              </div>
            } @else {
              <p class="rounded-xl border border-dashed border-outline-variant bg-surface p-6 text-center text-xs text-on-surface-variant">
                Selecciona una recomendación de la cola izquierda para revisar su detalle y registrar una decisión clínica.
              </p>
            }
          </section>
        </div>
      }

      <!-- SUBPANEL 2: CONTRAINDICACIONES Y CATÁLOGO -->
      @if (activeTab() === 'reglas') {
        <div class="grid gap-4 lg:grid-cols-12">
          <section class="rounded-2xl border border-outline-variant bg-surface-container-low p-5 lg:col-span-6 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <h2 class="text-sm font-bold text-on-surface">
                Matriz de Contraindicaciones ({{ contraindications().length }})
              </h2>
              <a routerLink="/limitaciones" class="text-xs font-semibold text-primary hover:underline">Administrar →</a>
            </div>
            @if (contraindications().length === 0) {
              <p class="rounded-xl border border-dashed border-outline-variant bg-surface p-4 text-xs text-on-surface-variant">
                Sin reglas de contraindicación registradas actualmente.
              </p>
            } @else {
              <div class="space-y-2">
                @for (rule of contraindications(); track rule.id) {
                  <div class="rounded-xl border border-outline-variant bg-surface p-3 text-xs">
                    <p class="font-semibold text-secondary">{{ exerciseNameById(rule.exerciseId) }}</p>
                    <p class="mt-1 text-on-surface-variant">{{ rule.reason }}</p>
                  </div>
                }
              </div>
            }
          </section>

          <section class="rounded-2xl border border-outline-variant bg-surface-container-low p-5 lg:col-span-6 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <h2 class="text-sm font-bold text-on-surface">Catálogo de ejercicios ({{ exercises().length }})</h2>
              <a routerLink="/ejercicios" class="text-xs font-semibold text-primary hover:underline">Ver catálogo →</a>
            </div>
            @if (exercises().length === 0) {
              <p class="rounded-xl border border-dashed border-outline-variant bg-surface p-4 text-xs text-on-surface-variant">
                Sin ejercicios cargados desde el catálogo.
              </p>
            } @else {
              <div class="space-y-2">
                @for (ex of exercises().slice(0, 6); track ex.id) {
                  <div class="flex items-center justify-between gap-2 rounded-xl border border-outline-variant bg-surface px-3 py-2.5 text-xs">
                    <div class="min-w-0">
                      <p class="truncate font-semibold text-on-surface">{{ ex.name }}</p>
                      <p class="text-[11px] text-on-surface-variant">{{ ex.muscleGroup | uiLabel:'muscleGroup' }} · {{ ex.difficultyLevel | uiLabel:'difficulty' }}</p>
                    </div>
                    <span class="text-[10px] font-semibold text-secondary">{{ ex.environment | uiLabel:'environment' }}</span>
                  </div>
                }
              </div>
            }
          </section>
        </div>
      }

      <!-- SUBPANEL 3: ASESORÍAS Y ALERTAS -->
      @if (activeTab() === 'alertas') {
        <div class="grid gap-4 md:grid-cols-2">
          <section class="rounded-2xl border border-outline-variant bg-surface-container-low p-5 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <h2 class="text-sm font-bold text-on-surface">Alertas de dolor o emergencia</h2>
              <span class="rounded-full border border-outline-variant bg-surface px-2.5 py-0.5 text-[10px] font-semibold text-on-surface-variant">
                En tiempo real
              </span>
            </div>
            <p class="rounded-xl border border-dashed border-outline-variant bg-surface p-4 text-xs text-on-surface-variant">
              No hay alertas activas en este momento. Cuando un atleta asignado envíe un reporte de dolor o emergencia, aparecerá en esta bandeja.
            </p>
          </section>

          <section class="rounded-2xl border border-outline-variant bg-surface-container-low p-5 space-y-3">
            <h2 class="text-sm font-bold text-on-surface">Solicitudes de asesoría</h2>
            <p class="rounded-xl border border-dashed border-outline-variant bg-surface p-4 text-xs text-on-surface-variant">
              Sin solicitudes abiertas por ahora. Aquí aparecerán tus clientes asignados y sus solicitudes de asesoría.
            </p>
          </section>
        </div>
      }
    </section>
  `,
})
export class TrainerDashboardPageComponent implements OnInit {
  private readonly dashboardApi = inject(DashboardApiService);
  private readonly recommendationsApi = inject(RecommendationsApiService);
  private readonly limitationsApi = inject(LimitationsApiService);
  private readonly exercisesApi = inject(ExercisesApiService);

  readonly tabs: ReadonlyArray<{ id: TrainerPanelTab; label: string; icon: string }> = [
    { id: 'validacion', label: 'Validación Clínica', icon: 'fact_check' },
    { id: 'reglas', label: 'Contraindicaciones y Catálogo', icon: 'gpp_maybe' },
    { id: 'alertas', label: 'Asesorías y Alertas', icon: 'notifications_active' },
  ];

  readonly activeTab = signal<TrainerPanelTab>('validacion');
  readonly loading = signal(true);
  readonly deciding = signal(false);
  readonly error = signal<string | null>(null);
  readonly feedback = signal<string | null>(null);

  readonly summary = signal<TrainerDashboardSummary | null>(null);
  readonly recommendations = signal<RecommendationSummary[]>([]);
  readonly selectedRecommendationId = signal<number | null>(null);
  readonly contraindications = signal<ContraindicationItem[]>([]);
  readonly exercises = signal<ExerciseCatalogItem[]>([]);

  decisionReason = '';

  readonly selectedRecommendation = computed(() => {
    const id = this.selectedRecommendationId();
    const list = this.recommendations();
    return list.find((r) => r.id === id) ?? list[0] ?? null;
  });

  private rulesLoaded = false;

  ngOnInit(): void {
    this.dashboardApi.getTrainerDashboard().subscribe({
      next: (data) => {
        this.summary.set(data);
        this.loading.set(false);
      },
      error: (err: Error) => {
        this.error.set(err.message);
        this.loading.set(false);
      },
    });
    this.loadRecommendations();
  }

  selectTab(tab: TrainerPanelTab): void {
    this.activeTab.set(tab);
    if (tab === 'reglas' && !this.rulesLoaded) {
      this.loadRulesPanel();
    }
  }

  loadRecommendations(): void {
    this.recommendationsApi.list().subscribe({
      next: (res) => {
        this.recommendations.set(res.items ?? []);
        if (this.selectedRecommendationId() === null && res.items?.length) {
          this.selectedRecommendationId.set(res.items[0].id);
        }
      },
      error: () => {
        // Mantiene bandeja vacía sin mostrar datos falsos
      },
    });
  }

  decide(rec: RecommendationSummary, decision: 'APROBADA' | 'RECHAZADA'): void {
    this.feedback.set(null);
    this.error.set(null);
    this.deciding.set(true);
    this.recommendationsApi
      .decide(rec.id, {
        decision,
        reason: this.decisionReason.trim() || undefined,
      })
      .subscribe({
        next: (res) => {
          this.deciding.set(false);
          this.decisionReason = '';
          this.feedback.set(
            `Propuesta marcada como ${formatUiLabel(res.validationStatus, 'status').toLowerCase()}.`,
          );
          this.loadRecommendations();
        },
        error: (err: Error) => {
          this.deciding.set(false);
          this.error.set(err.message);
        },
      });
  }

  exerciseNameById(exerciseId: number): string {
    return this.exercises().find((e) => e.id === exerciseId)?.name ?? `Regla de ejercicio (${exerciseId})`;
  }

  private loadRulesPanel(): void {
    this.rulesLoaded = true;
    this.limitationsApi.listContraindications().subscribe({
      next: (res) => this.contraindications.set(res.items ?? []),
      error: () => {
        // Mantiene lista vacía
      },
    });
    this.exercisesApi.listExercises({ size: 12 }).subscribe({
      next: (res) => this.exercises.set(res.items ?? []),
      error: () => {
        // Mantiene lista vacía
      },
    });
  }
}

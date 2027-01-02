import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  GeneratedRecommendationResponse,
  RecommendationEquipmentMode,
  RecommendationSummary,
} from '../../core/models/recommendations.models';
import { AuthApiService } from '../../core/services/auth-api.service';
import { RecommendationsApiService } from '../../core/services/recommendations-api.service';
import { FriendlyDatePipe } from '../../shared/pipes/friendly-date.pipe';
import { UiLabelPipe } from '../../shared/pipes/ui-label.pipe';
import { formatUiLabel } from '../../shared/utils/ui-labels.util';

@Component({
  selector: 'app-recommendations-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, RouterLink, UiLabelPipe, FriendlyDatePipe],
  template: `
    <section class="mx-auto max-w-6xl space-y-6">
      <header class="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span
            class="inline-flex items-center gap-1.5 rounded-full border border-primary/35 bg-primary-container px-3 py-1 text-xs font-semibold text-primary"
          >
            <span class="material-symbols-outlined text-sm">auto_awesome</span>
            Sugerencias personalizadas y seguras
          </span>
          <h1 class="mt-2 text-2xl font-bold text-on-surface sm:text-3xl">
            Sugerencias de Rutina y Revisión
          </h1>
          <p class="mt-1 text-sm text-on-surface-variant">
            Recibe rutinas adaptadas a tu nivel y seguras para tus lesiones, con revisión de un entrenador cuando corresponda.
          </p>
        </div>
        <a
          routerLink="/programas"
          class="rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2 text-xs font-semibold text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
        >
          Ver mis programas
        </a>
      </header>

      @if (feedback()) {
        <div class="rounded-2xl border border-primary/40 bg-primary-container p-3.5 text-sm text-primary">
          {{ feedback() }}
        </div>
      }

      @if (errorMessage()) {
        <div class="rounded-2xl border border-error/45 bg-error-container p-3.5 text-sm text-on-error-container">
          {{ errorMessage() }}
        </div>
      }

      <div class="grid gap-6 lg:grid-cols-12">
        <!-- Generador IA -->
        <div class="rounded-2xl border border-outline-variant bg-surface-container-low p-5 lg:col-span-5">
          <h2 class="text-base font-bold text-on-surface">Solicitar nueva sugerencia de rutina</h2>
          <p class="mt-1 text-xs text-on-surface-variant">
            Revisamos tu perfil y tus limitaciones físicas antes de crear tu rutina recomendada.
          </p>

          <form [formGroup]="form" (ngSubmit)="generate()" class="mt-4 space-y-3.5">
            <div>
              <label class="block text-xs font-semibold text-on-surface-variant" for="equipmentMode">Modalidad</label>
              <select
                id="equipmentMode"
                formControlName="equipmentMode"
                class="mt-1 w-full rounded-xl border border-outline-variant bg-surface px-3.5 py-2.5 text-sm text-on-surface focus:border-primary focus:outline-none"
              >
                <option value="CASA_SIN_EQUIPO">Casa sin equipo</option>
                <option value="CASA_CON_EQUIPO">Casa con equipo</option>
                <option value="GIMNASIO">Gimnasio</option>
              </select>
            </div>

            <div class="grid grid-cols-3 gap-2.5">
              <div>
                <label class="block text-xs font-semibold text-on-surface-variant" for="daysPerWeek">Días/sem</label>
                <input
                  id="daysPerWeek"
                  type="number"
                  formControlName="daysPerWeek"
                  min="1"
                  max="7"
                  class="mt-1 w-full rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface"
                />
              </div>
              <div>
                <label class="block text-xs font-semibold text-on-surface-variant" for="weeksCount">Semanas</label>
                <input
                  id="weeksCount"
                  type="number"
                  formControlName="weeksCount"
                  min="1"
                  max="12"
                  class="mt-1 w-full rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface"
                />
              </div>
              <div>
                <label class="block text-xs font-semibold text-on-surface-variant" for="sessionDurationMin">Minutos</label>
                <input
                  id="sessionDurationMin"
                  type="number"
                  formControlName="sessionDurationMin"
                  min="15"
                  max="120"
                  class="mt-1 w-full rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface"
                />
              </div>
            </div>

            <div>
              <label class="block text-xs font-semibold text-on-surface-variant" for="startDate">Fecha de inicio</label>
              <input
                id="startDate"
                type="date"
                formControlName="startDate"
                class="mt-1 w-full rounded-xl border border-outline-variant bg-surface px-3.5 py-2.5 text-sm text-on-surface"
              />
            </div>

            <button
              type="submit"
              [disabled]="generating()"
              class="w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-on-primary transition hover:brightness-110 disabled:opacity-50"
            >
              {{ generating() ? 'Generando propuesta segura...' : 'Generar propuesta con IA' }}
            </button>
          </form>

          @if (latestGenerated(); as gen) {
            <div class="mt-5 rounded-xl border border-secondary/35 bg-surface p-4 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <p class="text-sm font-bold text-on-surface">{{ gen.proposal.programName }}</p>
                <span class="rounded-full border border-tertiary/40 bg-tertiary-container px-2.5 py-0.5 text-[10px] font-bold text-tertiary">
                  {{ gen.validationStatus | uiLabel:'status' }}
                </span>
              </div>
              <p class="text-xs text-secondary">
                <strong>¿Por qué esta rutina?</strong> {{ gen.proposal.rationale }}
              </p>
              @if (gen.requiresTrainerApproval) {
                <p class="rounded-lg border border-tertiary/40 bg-tertiary-container p-2 text-[11px] text-tertiary">
                  Tienes limitaciones activas: esta propuesta requiere aprobación de un entrenador certificado antes de activarse.
                </p>
              }
              <p class="text-[11px] text-on-surface-variant">{{ gen.aiWarning }}</p>
            </div>
          }
        </div>

        <!-- Bandeja de recomendaciones y decisión -->
        <div class="rounded-2xl border border-outline-variant bg-surface-container-low p-5 lg:col-span-7">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h2 class="text-base font-bold text-on-surface">
                Historial y Bandeja de Revisiones ({{ recommendations().length }})
              </h2>
              <p class="text-xs text-on-surface-variant">
                Perfil: <strong class="text-secondary">{{ currentRoleLabel() | uiLabel:'role' }}</strong>
              </p>
            </div>
            <button
              type="button"
              (click)="loadRecommendations()"
              class="rounded-lg border border-outline-variant px-3 py-1.5 text-xs font-semibold text-on-surface-variant hover:bg-surface-container"
            >
              Recargar
            </button>
          </div>

          <div class="mt-3">
            <label class="block text-xs font-semibold text-on-surface-variant" for="decisionReason">
              Nota clínica / motivo de decisión (opcional)
            </label>
            <input
              id="decisionReason"
              type="text"
              [(ngModel)]="decisionReason"
              placeholder="Ej. Volumen adecuado para rodilla izquierda sin impacto"
              class="mt-1 w-full rounded-xl border border-outline-variant bg-surface px-3.5 py-2 text-xs text-on-surface focus:border-primary focus:outline-none"
            />
          </div>

          @if (loading()) {
            <p class="mt-4 text-sm text-on-surface-variant">Cargando recomendaciones...</p>
          } @else if (recommendations().length === 0) {
            <p class="mt-4 rounded-xl border border-outline-variant bg-surface p-4 text-xs text-on-surface-variant">
              Aún no hay recomendaciones registradas. Genera tu primera propuesta desde el panel izquierdo.
            </p>
          } @else {
            <div class="mt-4 space-y-3">
              @for (item of recommendations(); track item.id) {
                <article class="rounded-xl border border-outline-variant bg-surface p-4">
                  <div class="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p class="text-sm font-bold text-on-surface">
                        {{ item.programName || 'Plan sugerido' }}
                      </p>
                      <p class="mt-0.5 text-[11px] text-on-surface-variant">
                        {{ item.weeksCount }} {{ item.weeksCount === 1 ? 'semana' : 'semanas' }} · {{ item.generatedAt | friendlyDate }}
                      </p>
                    </div>
                    <span
                      [class]="
                        item.validationStatus === 'APROBADA'
                          ? 'rounded-full border border-primary/40 bg-primary-container px-2.5 py-0.5 text-[11px] font-bold text-primary'
                          : item.validationStatus === 'RECHAZADA'
                            ? 'rounded-full border border-error/40 bg-error-container px-2.5 py-0.5 text-[11px] font-bold text-error'
                            : 'rounded-full border border-tertiary/40 bg-tertiary-container px-2.5 py-0.5 text-[11px] font-bold text-tertiary'
                      "
                    >
                      {{ item.validationStatus | uiLabel:'status' }}
                    </span>
                  </div>

                  @if (item.requiresTrainerApproval) {
                    <p class="mt-2 text-xs text-tertiary">
                      Validación clínica obligatoria: requiere aprobación de entrenador certificado.
                    </p>
                  }

                  @if (item.validationStatus === 'PENDIENTE_VALIDACION') {
                    <div class="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        [disabled]="!canApprove(item) || decidingId() === item.id"
                        (click)="decide(item, 'APROBADA')"
                        class="rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-on-primary transition hover:brightness-110 disabled:opacity-40"
                      >
                        Aprobar
                      </button>
                      <button
                        type="button"
                        [disabled]="decidingId() === item.id"
                        (click)="decide(item, 'RECHAZADA')"
                        class="rounded-lg border border-error/45 px-3 py-1.5 text-xs font-semibold text-error hover:bg-error-container disabled:opacity-40"
                      >
                        Rechazar
                      </button>
                    </div>
                  }
                </article>
              }
            </div>
          }
        </div>
      </div>
    </section>
  `,
})
export class RecommendationsPageComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(RecommendationsApiService);
  private readonly authApi = inject(AuthApiService);

  decisionReason = '';

  readonly loading = signal(false);
  readonly generating = signal(false);
  readonly decidingId = signal<number | null>(null);
  readonly feedback = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly recommendations = signal<RecommendationSummary[]>([]);
  readonly latestGenerated = signal<GeneratedRecommendationResponse | null>(null);

  readonly isTrainerOrAdmin = computed(() =>
    this.authApi.hasAnyRole(['ENTRENADOR', 'ADMIN']),
  );
  readonly currentRoleLabel = computed(() => this.authApi.getUserRole() ?? 'ATLETA');

  readonly form = this.fb.group({
    equipmentMode: ['CASA_SIN_EQUIPO' as RecommendationEquipmentMode, [Validators.required]],
    daysPerWeek: [3, [Validators.required, Validators.min(1), Validators.max(7)]],
    weeksCount: [4, [Validators.required, Validators.min(1), Validators.max(12)]],
    sessionDurationMin: [45, [Validators.required, Validators.min(15), Validators.max(120)]],
    startDate: [new Date().toISOString().slice(0, 10), [Validators.required]],
  });

  ngOnInit(): void {
    this.loadRecommendations();
  }

  loadRecommendations(): void {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.api.list().subscribe({
      next: (res) => {
        this.recommendations.set(res.items);
        this.loading.set(false);
      },
      error: (err: Error) => {
        this.errorMessage.set(err.message);
        this.loading.set(false);
      },
    });
  }

  generate(): void {
    this.feedback.set(null);
    this.errorMessage.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    this.generating.set(true);
    this.api
      .generate({
        equipmentMode: this.form.controls.equipmentMode.value ?? 'CASA_SIN_EQUIPO',
        daysPerWeek: Number(this.form.controls.daysPerWeek.value ?? 3),
        weeksCount: Number(this.form.controls.weeksCount.value ?? 4),
        sessionDurationMin: Number(this.form.controls.sessionDurationMin.value ?? 45),
        startDate: this.form.controls.startDate.value ?? new Date().toISOString().slice(0, 10),
      })
      .subscribe({
        next: (res) => {
          this.generating.set(false);
          this.latestGenerated.set(res);
          this.feedback.set(
            `Propuesta "${res.proposal.programName}" creada (${formatUiLabel(res.validationStatus, 'status')}).`,
          );
          this.loadRecommendations();
        },
        error: (err: Error) => {
          this.generating.set(false);
          this.errorMessage.set(err.message);
        },
      });
  }

  canApprove(item: RecommendationSummary): boolean {
    return !item.requiresTrainerApproval || this.isTrainerOrAdmin();
  }

  decide(item: RecommendationSummary, decision: 'APROBADA' | 'RECHAZADA'): void {
    this.feedback.set(null);
    this.errorMessage.set(null);
    this.decidingId.set(item.id);
    this.api
      .decide(item.id, {
        decision,
        reason: this.decisionReason.trim() || undefined,
      })
      .subscribe({
        next: (res) => {
          this.decidingId.set(null);
          this.feedback.set(
            `Sugerencia marcada como ${formatUiLabel(res.validationStatus, 'status').toLowerCase()}.`,
          );
          this.loadRecommendations();
        },
        error: (err: Error) => {
          this.decidingId.set(null);
          this.errorMessage.set(err.message);
        },
      });
  }
}

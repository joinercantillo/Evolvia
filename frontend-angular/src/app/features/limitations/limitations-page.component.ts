import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  BODY_ZONE_PRESETS,
  ContraindicationItem,
  LimitationItem,
  LimitationSeverity,
  SafeExercisesResponse,
} from '../../core/models/limitations.models';
import { AuthApiService } from '../../core/services/auth-api.service';
import { LimitationsApiService } from '../../core/services/limitations-api.service';

@Component({
  selector: 'app-limitations-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <section class="mx-auto max-w-6xl space-y-6">
      <header class="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span
            class="inline-flex items-center gap-1.5 rounded-full border border-tertiary/40 bg-tertiary-container px-3 py-1 text-xs font-semibold text-tertiary"
          >
            <span class="material-symbols-outlined text-sm">healing</span>
            Seguridad Física y Contraindicaciones
          </span>
          <h1 class="mt-2 text-2xl font-bold text-on-surface sm:text-3xl">
            Limitaciones Físicas y Allowlist Determinista
          </h1>
          <p class="mt-1 text-sm text-on-surface-variant">
            Registra molestias o lesiones para que el Core recalcule en tiempo real los ejercicios seguros y bloqueados.
          </p>
        </div>
      </header>

      @if (disclaimer()) {
        <div class="rounded-2xl border border-info/35 bg-surface-container-low p-4 text-xs text-on-surface-variant">
          <strong class="text-info">Aviso clínico:</strong> {{ disclaimer() }}
        </div>
      }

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
        <!-- Registro de limitación -->
        <div class="space-y-5 lg:col-span-5">
          @if (canRegisterLimitation()) {
            <div class="rounded-2xl border border-outline-variant bg-surface-container-low p-5">
              <h2 class="text-base font-bold text-on-surface">Declarar nueva limitación</h2>
              <p class="mt-1 text-xs text-on-surface-variant">
                Selecciona una zona corporal frecuente o escribe la zona afectada.
              </p>

              <div class="mt-3 flex flex-wrap gap-1.5">
                @for (zone of bodyZones; track zone) {
                  <button
                    type="button"
                    (click)="selectZone(zone)"
                    [class]="
                      limitationForm.controls.bodyZone.value === zone
                        ? 'rounded-lg border border-primary/50 bg-primary-container px-2.5 py-1 text-xs font-semibold text-primary'
                        : 'rounded-lg border border-outline-variant bg-surface-container px-2.5 py-1 text-xs text-on-surface-variant hover:text-on-surface'
                    "
                  >
                    {{ zone }}
                  </button>
                }
              </div>

              <form [formGroup]="limitationForm" (ngSubmit)="createLimitation()" class="mt-4 space-y-3.5">
                <div>
                  <label class="block text-xs font-semibold text-on-surface-variant" for="bodyZone">Zona corporal</label>
                  <input
                    id="bodyZone"
                    type="text"
                    formControlName="bodyZone"
                    placeholder="Ej. rodilla izquierda"
                    class="mt-1 w-full rounded-xl border border-outline-variant bg-surface px-3.5 py-2.5 text-sm text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label class="block text-xs font-semibold text-on-surface-variant" for="severity">Severidad</label>
                  <select
                    id="severity"
                    formControlName="severity"
                    class="mt-1 w-full rounded-xl border border-outline-variant bg-surface px-3.5 py-2.5 text-sm text-on-surface focus:border-primary focus:outline-none"
                  >
                    <option value="LEVE">LEVE</option>
                    <option value="MODERADA">MODERADA</option>
                    <option value="SEVERA">SEVERA</option>
                  </select>
                </div>

                <div>
                  <label class="block text-xs font-semibold text-on-surface-variant" for="description">Descripción (opcional)</label>
                  <textarea
                    id="description"
                    rows="3"
                    formControlName="description"
                    placeholder="Ej. Molestia al realizar saltos o flexión profunda"
                    class="mt-1 w-full rounded-xl border border-outline-variant bg-surface px-3.5 py-2.5 text-sm text-on-surface focus:border-primary focus:outline-none"
                  ></textarea>
                </div>

                <button
                  type="submit"
                  [disabled]="saving()"
                  class="w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-on-primary transition hover:brightness-110 disabled:opacity-50"
                >
                  {{ saving() ? 'Registrando...' : 'Registrar limitación y recalcular allowlist' }}
                </button>
              </form>
            </div>
          }

          <!-- Listado de limitaciones -->
          <div class="rounded-2xl border border-outline-variant bg-surface-container-low p-5">
            <div class="flex items-center justify-between gap-2">
              <h2 class="text-base font-bold text-on-surface">Mis limitaciones ({{ limitations().length }})</h2>
              <button
                type="button"
                (click)="loadData()"
                class="rounded-lg border border-outline-variant px-2.5 py-1 text-xs font-semibold text-on-surface-variant hover:bg-surface-container"
              >
                Actualizar
              </button>
            </div>

            @if (loading()) {
              <p class="mt-4 text-sm text-on-surface-variant">Cargando limitaciones...</p>
            } @else if (limitations().length === 0) {
              <p class="mt-4 rounded-xl border border-outline-variant bg-surface p-4 text-xs text-on-surface-variant">
                No tienes limitaciones registradas actualmente.
              </p>
            } @else {
              <div class="mt-4 space-y-3">
                @for (item of limitations(); track item.id) {
                  <article class="rounded-xl border border-outline-variant bg-surface p-3.5">
                    <div class="flex items-start justify-between gap-2">
                      <div>
                        <p class="text-sm font-bold text-on-surface">{{ item.bodyZone }}</p>
                        <p class="mt-0.5 text-xs text-on-surface-variant">
                          {{ item.description || 'Sin descripción adicional' }}
                        </p>
                      </div>
                      <span
                        [class]="
                          item.status === 'ACTIVA'
                            ? 'rounded-full border border-tertiary/40 bg-tertiary-container px-2.5 py-0.5 text-[11px] font-bold text-tertiary'
                            : 'rounded-full border border-secondary/40 bg-secondary-container px-2.5 py-0.5 text-[11px] font-bold text-secondary'
                        "
                      >
                        {{ item.status }}
                      </span>
                    </div>
                    <div class="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span class="font-mono text-on-surface-variant">
                        Severidad: <strong class="text-on-surface">{{ item.severity }}</strong> · {{ item.reportDate }}
                      </span>
                      @if (canRegisterLimitation()) {
                        <button
                          type="button"
                          (click)="toggleStatus(item)"
                          class="rounded-lg border border-outline-variant px-2.5 py-1 text-xs font-semibold text-primary hover:bg-surface-container"
                        >
                          {{ item.status === 'ACTIVA' ? 'Marcar resuelta' : 'Reactivar' }}
                        </button>
                      }
                    </div>
                  </article>
                }
              </div>
            }
          </div>
        </div>

        <!-- Allowlist determinista -->
        <div class="space-y-5 lg:col-span-7">
          <div class="rounded-2xl border border-outline-variant bg-surface-container-low p-5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 class="text-base font-bold text-on-surface">Motor determinista (Allowlist segura)</h2>
                @if (safeExercises(); as safe) {
                  <p class="text-xs text-on-surface-variant">
                    Versión de reglas <span class="font-mono text-secondary">{{ safe.rulesVersion }}</span> ·
                    Limitaciones activas: <strong class="font-mono text-on-surface">{{ safe.activeLimitationsCount }}</strong>
                  </p>
                }
              </div>
            </div>

            @if (safeExercises(); as safe) {
              <div class="mt-4 grid gap-4 md:grid-cols-2">
                <div class="rounded-xl border border-secondary/30 bg-surface p-4">
                  <h3 class="text-xs font-bold tracking-wider text-secondary uppercase">
                    Permitidos ({{ safe.allowedExercises.length }})
                  </h3>
                  <ul class="mt-3 space-y-2">
                    @for (ex of safe.allowedExercises; track ex.exerciseId) {
                      <li class="rounded-lg border border-outline-variant bg-surface-container-low px-3 py-2 text-xs">
                        <p class="font-semibold text-on-surface">{{ ex.name }}</p>
                        <p class="text-[11px] text-on-surface-variant">{{ ex.muscleGroup }} · {{ ex.difficultyLevel }}</p>
                      </li>
                    }
                  </ul>
                </div>

                <div class="rounded-xl border border-error/35 bg-surface p-4">
                  <h3 class="text-xs font-bold tracking-wider text-error uppercase">
                    Bloqueados ({{ safe.blockedExercises.length }})
                  </h3>
                  @if (safe.blockedExercises.length === 0) {
                    <p class="mt-3 text-xs text-on-surface-variant">
                      No hay ejercicios bloqueados con tus condiciones actuales.
                    </p>
                  } @else {
                    <ul class="mt-3 space-y-2">
                      @for (ex of safe.blockedExercises; track ex.exerciseId) {
                        <li class="rounded-lg border border-error/30 bg-error-container/50 px-3 py-2 text-xs">
                          <p class="font-semibold text-on-surface">{{ ex.name }}</p>
                          @for (reason of ex.reasons; track reason.code + reason.message) {
                            <p class="mt-1 text-[11px] text-on-error-container">
                              [{{ reason.code }}] {{ reason.message }}
                            </p>
                          }
                        </li>
                      }
                    </ul>
                  }
                </div>
              </div>
            }
          </div>

          <!-- Matriz de Contraindicaciones (Entrenador / Admin) -->
          @if (canManageContraindications()) {
            <div class="rounded-2xl border border-outline-variant bg-surface-container-low p-5">
              <h2 class="text-base font-bold text-on-surface">
                Matriz de Contraindicaciones ({{ contraindications().length }})
              </h2>
              <p class="mt-1 text-xs text-on-surface-variant">
                Solo Entrenador y Administrador: vincula un ejercicio con una limitación para bloqueo explícito e invalidación automática de recomendaciones IA.
              </p>

              <form [formGroup]="contraindicationForm" (ngSubmit)="createContraindication()" class="mt-4 grid gap-3 sm:grid-cols-3">
                <input
                  type="number"
                  formControlName="exerciseId"
                  placeholder="ID Ejercicio"
                  class="rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
                />
                <input
                  type="number"
                  formControlName="limitationId"
                  placeholder="ID Limitación"
                  class="rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
                />
                <input
                  type="text"
                  formControlName="reason"
                  placeholder="Motivo clínico del bloqueo"
                  class="rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
                />
                <button
                  type="submit"
                  [disabled]="savingContraindication()"
                  class="sm:col-span-3 rounded-xl border border-tertiary/50 bg-tertiary-container px-4 py-2 text-xs font-bold text-tertiary hover:brightness-110 disabled:opacity-50"
                >
                  {{ savingContraindication() ? 'Guardando regla...' : 'Registrar regla de contraindicación' }}
                </button>
              </form>

              @if (contraindications().length > 0) {
                <div class="mt-4 space-y-2">
                  @for (rule of contraindications(); track rule.id) {
                    <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-outline-variant bg-surface px-3.5 py-2.5 text-xs">
                      <span class="font-mono text-secondary">
                        Ejercicio #{{ rule.exerciseId }} ↔ Limitación #{{ rule.limitationId }}
                      </span>
                      <span class="text-on-surface-variant">{{ rule.reason }}</span>
                    </div>
                  }
                </div>
              }
            </div>
          }
        </div>
      </div>
    </section>
  `,
})
export class LimitationsPageComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly limitationsApi = inject(LimitationsApiService);
  private readonly authApi = inject(AuthApiService);

  readonly bodyZones = BODY_ZONE_PRESETS;
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly savingContraindication = signal(false);
  readonly feedback = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly disclaimer = signal<string | null>(null);

  readonly limitations = signal<LimitationItem[]>([]);
  readonly safeExercises = signal<SafeExercisesResponse | null>(null);
  readonly contraindications = signal<ContraindicationItem[]>([]);

  readonly canRegisterLimitation = computed(() =>
    this.authApi.hasAnyRole(['ATLETA', 'ADMIN']),
  );
  readonly canManageContraindications = computed(() =>
    this.authApi.hasAnyRole(['ENTRENADOR', 'ADMIN']),
  );

  readonly limitationForm = this.fb.group({
    bodyZone: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    severity: ['MODERADA' as LimitationSeverity, [Validators.required]],
    description: ['', [Validators.maxLength(1000)]],
  });

  readonly contraindicationForm = this.fb.group({
    exerciseId: [null as number | null, [Validators.required, Validators.min(1)]],
    limitationId: [null as number | null, [Validators.required, Validators.min(1)]],
    reason: ['', [Validators.required, Validators.minLength(4)]],
  });

  ngOnInit(): void {
    this.loadData();
  }

  selectZone(zone: string): void {
    this.limitationForm.controls.bodyZone.setValue(zone);
  }

  loadData(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.limitationsApi.listLimitations('ALL').subscribe({
      next: (res) => {
        this.limitations.set(res.items);
        this.disclaimer.set(res.disclaimer);
        this.loading.set(false);
      },
      error: (err: Error) => {
        this.errorMessage.set(err.message);
        this.loading.set(false);
      },
    });

    this.limitationsApi.getSafeExercises().subscribe({
      next: (res) => {
        this.safeExercises.set(res);
        if (!this.disclaimer()) {
          this.disclaimer.set(res.disclaimer);
        }
      },
      error: () => {
        // Mantiene la vista usable si falla la evaluación auxiliar
      },
    });

    if (this.canManageContraindications()) {
      this.limitationsApi.listContraindications().subscribe({
        next: (res) => this.contraindications.set(res.items),
        error: () => {
          // Error ya gestionado si ocurre en mutación
        },
      });
    }
  }

  createLimitation(): void {
    this.feedback.set(null);
    this.errorMessage.set(null);
    this.limitationForm.markAllAsTouched();
    if (this.limitationForm.invalid) {
      this.errorMessage.set('Indica la zona corporal y la severidad para registrar la limitación.');
      return;
    }

    this.saving.set(true);
    this.limitationsApi
      .createLimitation({
        bodyZone: (this.limitationForm.controls.bodyZone.value ?? '').trim(),
        severity: this.limitationForm.controls.severity.value ?? 'MODERADA',
        description: this.limitationForm.controls.description.value?.trim() || undefined,
      })
      .subscribe({
        next: (res) => {
          this.saving.set(false);
          this.feedback.set(
            `Limitación registrada. Recomendaciones IA invalidadas: ${res.invalidatedRecommendations}.`,
          );
          this.limitationForm.reset({ bodyZone: '', severity: 'MODERADA', description: '' });
          this.loadData();
        },
        error: (err: Error) => {
          this.saving.set(false);
          this.errorMessage.set(err.message);
        },
      });
  }

  toggleStatus(item: LimitationItem): void {
    this.feedback.set(null);
    this.errorMessage.set(null);
    const nextStatus = item.status === 'ACTIVA' ? 'RESUELTA' : 'ACTIVA';
    this.limitationsApi.updateLimitation(item.id, { status: nextStatus }).subscribe({
      next: () => {
        this.feedback.set(`Limitación "${item.bodyZone}" actualizada a ${nextStatus}.`);
        this.loadData();
      },
      error: (err: Error) => this.errorMessage.set(err.message),
    });
  }

  createContraindication(): void {
    this.feedback.set(null);
    this.errorMessage.set(null);
    this.contraindicationForm.markAllAsTouched();
    if (this.contraindicationForm.invalid) {
      this.errorMessage.set('Completa ID de ejercicio, ID de limitación y motivo clínico.');
      return;
    }

    this.savingContraindication.set(true);
    this.limitationsApi
      .createContraindication({
        exerciseId: Number(this.contraindicationForm.controls.exerciseId.value),
        limitationId: Number(this.contraindicationForm.controls.limitationId.value),
        reason: (this.contraindicationForm.controls.reason.value ?? '').trim(),
      })
      .subscribe({
        next: () => {
          this.savingContraindication.set(false);
          this.feedback.set('Regla de contraindicación registrada correctamente.');
          this.contraindicationForm.reset();
          this.loadData();
        },
        error: (err: Error) => {
          this.savingContraindication.set(false);
          this.errorMessage.set(err.message);
        },
      });
  }
}

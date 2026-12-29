import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminDashboardSummary } from '../../core/models/dashboard.models';
import { ExerciseCatalogItem } from '../../core/models/exercise.models';
import { ContraindicationItem } from '../../core/models/limitations.models';
import { DashboardApiService } from '../../core/services/dashboard-api.service';
import { ExercisesApiService } from '../../core/services/exercises-api.service';
import { LimitationsApiService } from '../../core/services/limitations-api.service';

export type AdminPanelTab = 'metricas' | 'catalogo' | 'operacion';

@Component({
  selector: 'app-admin-dashboard-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <section class="mx-auto max-w-6xl space-y-5">
      <header class="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span
            class="inline-flex items-center gap-1.5 rounded-full border border-tertiary/40 bg-tertiary-container px-3 py-1 text-xs font-semibold text-tertiary"
          >
            <span class="material-symbols-outlined text-sm" aria-hidden="true">admin_panel_settings</span>
            Portal Administrador
          </span>
          <h1 class="mt-2 font-headline text-2xl font-bold text-on-surface sm:text-3xl">
            Panel de Operación y Parametrización
          </h1>
          <p class="mt-1 text-xs text-on-surface-variant sm:text-sm">
            Supervisa métricas reales de la plataforma, catálogo maestro y reglas clínicas desde subpaneles integrados.
          </p>
        </div>

        <div class="flex flex-wrap gap-2">
          <a
            routerLink="/trainer"
            class="rounded-xl border border-secondary/40 bg-secondary-container px-3.5 py-2 text-xs font-semibold text-secondary hover:brightness-110"
          >
            Portal Entrenador
          </a>
          <a
            routerLink="/athlete"
            class="rounded-xl border border-primary/40 bg-primary-container px-3.5 py-2 text-xs font-semibold text-primary hover:brightness-110"
          >
            Portal Atleta
          </a>
        </div>
      </header>

      <!-- Sub-navegación interna estilo Stitch -->
      <nav
        aria-label="Subsecciones del panel administrador"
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

      <!-- SUBPANEL 1: MÉTRICAS GLOBALES (adaptado de Admin 5 en Stitch, conectado al BFF real) -->
      @if (activeTab() === 'metricas') {
        @if (loading()) {
          <div class="grid gap-4 sm:grid-cols-3">
            @for (item of [1, 2, 3]; track item) {
              <div class="h-28 animate-pulse rounded-2xl border border-outline-variant bg-surface-container-low"></div>
            }
          </div>
        } @else if (summary(); as data) {
          @if (data.partialFailures.length > 0) {
            <div class="rounded-xl border border-tertiary/40 bg-tertiary-container/40 p-3 text-xs text-tertiary">
              Fuentes no disponibles al consolidar métricas: {{ data.partialFailures.join(', ') }}.
            </div>
          }

          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <article class="flex items-center gap-3.5 rounded-xl border border-outline-variant bg-surface-container-low p-4">
              <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-container text-primary">
                <span class="material-symbols-outlined text-xl" aria-hidden="true">fitness_center</span>
              </span>
              <div>
                <p class="font-mono text-xl font-bold text-on-surface tabular-nums">{{ data.catalogExercisesCount }}</p>
                <p class="text-xs text-on-surface-variant">Ejercicios en catálogo</p>
              </div>
            </article>

            <article class="flex items-center gap-3.5 rounded-xl border border-outline-variant bg-surface-container-low p-4">
              <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-tertiary-container text-tertiary">
                <span class="material-symbols-outlined text-xl" aria-hidden="true">gpp_maybe</span>
              </span>
              <div>
                <p class="font-mono text-xl font-bold text-on-surface tabular-nums">{{ data.contraindicationsCount }}</p>
                <p class="text-xs text-on-surface-variant">Reglas clínicas activas</p>
              </div>
            </article>

            <article class="flex items-center gap-3.5 rounded-xl border border-outline-variant bg-surface-container-low p-4">
              <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary-container text-secondary">
                <span class="material-symbols-outlined text-xl" aria-hidden="true">calendar_month</span>
              </span>
              <div>
                <p class="font-mono text-xl font-bold text-on-surface tabular-nums">{{ data.ownProgramsCount }}</p>
                <p class="text-xs text-on-surface-variant">Programas consultados</p>
              </div>
            </article>

            <article class="flex items-center gap-3.5 rounded-xl border border-outline-variant bg-surface-container-low p-4">
              <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-container text-primary">
                <span class="material-symbols-outlined text-xl" aria-hidden="true">hub</span>
              </span>
              <div>
                <p class="font-mono text-xl font-bold text-on-surface tabular-nums">{{ data.inheritedPortals.length }}</p>
                <p class="text-xs text-on-surface-variant">Portales habilitados</p>
              </div>
            </article>
          </div>

          <section class="rounded-2xl border border-outline-variant bg-surface-container-low p-5 space-y-3">
            <h2 class="text-sm font-bold text-on-surface">Estado de métricas avanzadas</h2>
            <p class="text-xs text-on-surface-variant">
              Las series históricas de usuarios activos, distribución por objetivo y adherencia semanal se poblarán automáticamente desde el Core al implementarse el endpoint de analítica agregada (<span class="font-mono text-primary">HU-032</span>).
            </p>
          </section>
        }
      }

      <!-- SUBPANEL 2: CATÁLOGO MAESTRO Y MATRIZ DE CONTRAINDICACIONES -->
      @if (activeTab() === 'catalogo') {
        <div class="grid gap-4 lg:grid-cols-12">
          <section class="rounded-2xl border border-outline-variant bg-surface-container-low p-5 lg:col-span-7 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 class="text-sm font-bold text-on-surface">Biblioteca de ejercicios ({{ exercises().length }})</h2>
              <a routerLink="/ejercicios" class="text-xs font-semibold text-primary hover:underline">Abrir catálogo →</a>
            </div>

            <div class="flex gap-2">
              <input
                type="text"
                [(ngModel)]="catalogSearch"
                (keyup.enter)="loadCatalogAndRules()"
                placeholder="Buscar ejercicio por nombre..."
                class="flex-1 rounded-xl border border-outline-variant bg-surface px-3 py-2 text-xs text-on-surface focus:border-primary focus:outline-none"
              />
              <button
                type="button"
                (click)="loadCatalogAndRules()"
                class="rounded-xl border border-outline-variant px-3 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container"
              >
                Filtrar
              </button>
            </div>

            @if (exercises().length === 0) {
              <p class="rounded-xl border border-dashed border-outline-variant bg-surface p-4 text-xs text-on-surface-variant">
                Sin resultados en el catálogo de ejercicios.
              </p>
            } @else {
              <div class="space-y-2">
                @for (ex of exercises(); track ex.id) {
                  <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-outline-variant bg-surface px-3.5 py-2.5 text-xs">
                    <div>
                      <p class="font-semibold text-on-surface">{{ ex.name }}</p>
                      <p class="text-[11px] text-on-surface-variant">{{ ex.muscleGroup }} · {{ ex.difficultyLevel }} · {{ ex.equipment }}</p>
                    </div>
                    <span class="rounded bg-secondary-container px-2 py-0.5 font-mono text-[10px] text-secondary">
                      {{ ex.environment }}
                    </span>
                  </div>
                }
              </div>
            }
          </section>

          <section class="rounded-2xl border border-outline-variant bg-surface-container-low p-5 lg:col-span-5 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <h2 class="text-sm font-bold text-on-surface">Matriz clínica ({{ contraindications().length }})</h2>
              <a routerLink="/limitaciones" class="text-xs font-semibold text-primary hover:underline">Gestionar →</a>
            </div>
            @if (contraindications().length === 0) {
              <p class="rounded-xl border border-dashed border-outline-variant bg-surface p-4 text-xs text-on-surface-variant">
                No hay contraindicaciones registradas todavía.
              </p>
            } @else {
              <div class="space-y-2">
                @for (rule of contraindications(); track rule.id) {
                  <div class="rounded-xl border border-outline-variant bg-surface p-3 text-xs">
                    <p class="font-mono text-tertiary">Ejercicio #{{ rule.exerciseId }} ↔ Limitación #{{ rule.limitationId }}</p>
                    <p class="mt-1 text-on-surface-variant">{{ rule.reason }}</p>
                  </div>
                }
              </div>
            }
          </section>
        </div>
      }

      <!-- SUBPANEL 3: OPERACIÓN (USUARIOS Y VERIFICACIÓN DE ENTRENADORES — listo para HU-030 / HU-033) -->
      @if (activeTab() === 'operacion') {
        <div class="grid gap-4 md:grid-cols-2">
          <section class="rounded-2xl border border-outline-variant bg-surface-container-low p-5 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <h2 class="text-sm font-bold text-on-surface">Usuarios y Roles</h2>
              <span class="rounded bg-surface px-2 py-0.5 font-mono text-[10px] text-primary">HU-030</span>
            </div>
            <p class="rounded-xl border border-dashed border-outline-variant bg-surface p-4 text-xs text-on-surface-variant">
              Contenedor listo para la tabla paginada, filtros por rol (<span class="font-mono">ATLETA / ENTRENADOR / ADMIN</span>), cambio de rol y activación/desactivación de cuentas en cuanto se habilite <span class="font-mono">/api/v1/admin/users</span>.
            </p>
          </section>

          <section class="rounded-2xl border border-outline-variant bg-surface-container-low p-5 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <h2 class="text-sm font-bold text-on-surface">Verificación de Entrenadores</h2>
              <span class="rounded bg-surface px-2 py-0.5 font-mono text-[10px] text-primary">HU-033 / HU-026</span>
            </div>
            <p class="rounded-xl border border-dashed border-outline-variant bg-surface p-4 text-xs text-on-surface-variant">
              Contenedor listo para la bandeja de solicitudes de certificación (<span class="font-mono">CONSENTIMIENTO_ENTRENADOR</span>) y controles de aprobación o rechazo en cuanto se habilite <span class="font-mono">/api/v1/admin/trainers/verifications</span>.
            </p>
          </section>
        </div>
      }
    </section>
  `,
})
export class AdminDashboardPageComponent implements OnInit {
  private readonly dashboardApi = inject(DashboardApiService);
  private readonly exercisesApi = inject(ExercisesApiService);
  private readonly limitationsApi = inject(LimitationsApiService);

  readonly tabs: ReadonlyArray<{ id: AdminPanelTab; label: string; icon: string }> = [
    { id: 'metricas', label: 'Métricas Globales', icon: 'analytics' },
    { id: 'catalogo', label: 'Catálogo y Reglas', icon: 'rule' },
    { id: 'operacion', label: 'Usuarios y Entrenadores', icon: 'manage_accounts' },
  ];

  readonly activeTab = signal<AdminPanelTab>('metricas');
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly summary = signal<AdminDashboardSummary | null>(null);

  catalogSearch = '';
  readonly exercises = signal<ExerciseCatalogItem[]>([]);
  readonly contraindications = signal<ContraindicationItem[]>([]);

  private catalogLoaded = false;

  ngOnInit(): void {
    this.dashboardApi.getAdminDashboard().subscribe({
      next: (data) => {
        this.summary.set(data);
        this.loading.set(false);
      },
      error: (err: Error) => {
        this.error.set(err.message);
        this.loading.set(false);
      },
    });
  }

  selectTab(tab: AdminPanelTab): void {
    this.activeTab.set(tab);
    if (tab === 'catalogo' && !this.catalogLoaded) {
      this.loadCatalogAndRules();
    }
  }

  loadCatalogAndRules(): void {
    this.catalogLoaded = true;
    this.exercisesApi.listExercises({ q: this.catalogSearch || undefined, size: 12 }).subscribe({
      next: (res) => this.exercises.set(res.items ?? []),
      error: () => {
        // Mantiene lista vacía
      },
    });
    this.limitationsApi.listContraindications().subscribe({
      next: (res) => this.contraindications.set(res.items ?? []),
      error: () => {
        // Mantiene lista vacía
      },
    });
  }
}

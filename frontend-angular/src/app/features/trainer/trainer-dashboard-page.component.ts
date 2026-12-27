import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TrainerDashboardSummary } from '../../core/models/dashboard.models';
import { DashboardApiService } from '../../core/services/dashboard-api.service';

@Component({
  selector: 'app-trainer-dashboard-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <section class="mx-auto max-w-6xl space-y-6">
      <header class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span
            class="inline-flex items-center gap-1.5 rounded-full border border-secondary/35 bg-secondary-container px-3 py-1 text-xs font-semibold text-secondary"
          >
            <span class="material-symbols-outlined text-sm">clinical_notes</span>
            Portal Entrenador Digital
          </span>
          <h1 class="mt-2 text-2xl font-bold text-on-surface sm:text-3xl">
            Consola de Supervisión y Validación Clínica
          </h1>
          <p class="mt-1 text-sm text-on-surface-variant">
            Gestiona reglas de contraindicación, revisa recomendaciones IA y consulta el catálogo técnico.
          </p>
        </div>
      </header>

      @if (error()) {
        <div class="rounded-2xl border border-error/40 bg-error-container p-4 text-sm text-on-error-container">
          {{ error() }}
        </div>
      }

      @if (loading()) {
        <div class="grid gap-4 sm:grid-cols-3">
          @for (item of [1, 2, 3]; track item) {
            <div class="h-28 animate-pulse rounded-2xl border border-outline-variant bg-surface-container-low"></div>
          }
        </div>
      } @else if (summary(); as data) {
        <div class="grid gap-4 sm:grid-cols-3">
          <div class="rounded-2xl border border-outline-variant bg-surface-container-low p-5">
            <p class="text-xs font-semibold tracking-wider text-on-surface-variant uppercase">Reglas de contraindicación</p>
            <p class="mt-2 font-mono text-2xl font-bold text-tertiary tabular-nums">
              {{ data.contraindicationsCount }}
            </p>
            <a routerLink="/limitaciones" class="mt-1 inline-block text-xs font-semibold text-primary hover:underline">
              Gestionar matriz →
            </a>
          </div>

          <div class="rounded-2xl border border-outline-variant bg-surface-container-low p-5">
            <p class="text-xs font-semibold tracking-wider text-on-surface-variant uppercase">Catálogo de ejercicios</p>
            <p class="mt-2 font-mono text-2xl font-bold text-secondary tabular-nums">
              {{ data.catalogExercisesCount }}
            </p>
            <a routerLink="/ejercicios" class="mt-1 inline-block text-xs font-semibold text-primary hover:underline">
              Explorar catálogo →
            </a>
          </div>

          <div class="rounded-2xl border border-outline-variant bg-surface-container-low p-5">
            <p class="text-xs font-semibold tracking-wider text-on-surface-variant uppercase">Validaciones pendientes</p>
            <p class="mt-2 font-mono text-2xl font-bold text-primary tabular-nums">
              {{ data.pendingValidationsCount }}
            </p>
            <a routerLink="/recomendaciones" class="mt-1 inline-block text-xs font-semibold text-primary hover:underline">
              Ir a bandeja clínica →
            </a>
          </div>
        </div>

        <div class="grid gap-4 md:grid-cols-3">
          <a
            routerLink="/recomendaciones"
            class="rounded-2xl border border-outline-variant bg-surface-container-low p-5 transition hover:border-secondary/40 hover:bg-surface-container"
          >
            <span class="material-symbols-outlined text-2xl text-primary">fact_check</span>
            <h2 class="mt-3 text-base font-bold text-on-surface">Bandeja de Validación Clínica</h2>
            <p class="mt-1 text-xs text-on-surface-variant">
              Aprueba o rechaza propuestas generadas por IA con motivo clínico trazable.
            </p>
          </a>

          <a
            routerLink="/limitaciones"
            class="rounded-2xl border border-outline-variant bg-surface-container-low p-5 transition hover:border-secondary/40 hover:bg-surface-container"
          >
            <span class="material-symbols-outlined text-2xl text-tertiary">gpp_maybe</span>
            <h2 class="mt-3 text-base font-bold text-on-surface">Matriz de Contraindicaciones</h2>
            <p class="mt-1 text-xs text-on-surface-variant">
              Asocia ejercicios y limitaciones para reforzar el bloqueo determinista del Core.
            </p>
          </a>

          <div class="rounded-2xl border border-dashed border-outline-variant bg-surface-container-low/60 p-5">
            <span class="material-symbols-outlined text-2xl text-on-surface-variant">groups</span>
            <h2 class="mt-3 text-base font-bold text-on-surface">Clientes Asignados y Alertas</h2>
            <p class="mt-1 text-xs text-on-surface-variant">
              El directorio de atletas asignados, chat en vivo y videollamadas se conectan en las historias
              <span class="font-mono text-secondary">HU-025</span>, <span class="font-mono text-secondary">HU-027</span> y <span class="font-mono text-secondary">HU-028</span>.
            </p>
          </div>
        </div>
      }
    </section>
  `,
})
export class TrainerDashboardPageComponent implements OnInit {
  private readonly dashboardApi = inject(DashboardApiService);

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly summary = signal<TrainerDashboardSummary | null>(null);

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
  }
}

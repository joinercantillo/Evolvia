import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminDashboardSummary } from '../../core/models/dashboard.models';
import { DashboardApiService } from '../../core/services/dashboard-api.service';

@Component({
  selector: 'app-admin-dashboard-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <section class="mx-auto max-w-6xl space-y-6">
      <header class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span
            class="inline-flex items-center gap-1.5 rounded-full border border-tertiary/40 bg-tertiary-container px-3 py-1 text-xs font-semibold text-tertiary"
          >
            <span class="material-symbols-outlined text-sm">admin_panel_settings</span>
            Portal Administrador
          </span>
          <h1 class="mt-2 text-2xl font-bold text-on-surface sm:text-3xl">
            Panel de Operación y Parametrización
          </h1>
          <p class="mt-1 text-sm text-on-surface-variant">
            Acceso global heredado sobre portales de Atleta y Entrenador, más parametrización clínica y catálogo.
          </p>
        </div>
        <div class="flex flex-wrap gap-2">
          <a
            routerLink="/trainer"
            class="rounded-xl border border-secondary/40 bg-secondary-container px-3.5 py-2 text-xs font-semibold text-secondary hover:brightness-110"
          >
            Ver Portal Entrenador
          </a>
          <a
            routerLink="/athlete"
            class="rounded-xl border border-primary/40 bg-primary-container px-3.5 py-2 text-xs font-semibold text-primary hover:brightness-110"
          >
            Ver Portal Atleta
          </a>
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
            <p class="text-xs font-semibold tracking-wider text-on-surface-variant uppercase">Ejercicios en catálogo</p>
            <p class="mt-2 font-mono text-2xl font-bold text-primary tabular-nums">
              {{ data.catalogExercisesCount }}
            </p>
            <a routerLink="/ejercicios" class="mt-1 inline-block text-xs font-semibold text-primary hover:underline">
              Revisar biblioteca →
            </a>
          </div>

          <div class="rounded-2xl border border-outline-variant bg-surface-container-low p-5">
            <p class="text-xs font-semibold tracking-wider text-on-surface-variant uppercase">Matriz de contraindicaciones</p>
            <p class="mt-2 font-mono text-2xl font-bold text-tertiary tabular-nums">
              {{ data.contraindicationsCount }}
            </p>
            <a routerLink="/limitaciones" class="mt-1 inline-block text-xs font-semibold text-primary hover:underline">
              Administrar reglas →
            </a>
          </div>

          <div class="rounded-2xl border border-outline-variant bg-surface-container-low p-5">
            <p class="text-xs font-semibold tracking-wider text-on-surface-variant uppercase">Portales habilitados</p>
            <p class="mt-2 font-mono text-2xl font-bold text-secondary tabular-nums">
              {{ data.inheritedPortals.length }}
            </p>
            <p class="mt-1 text-xs text-on-surface-variant">Atleta · Entrenador · Admin</p>
          </div>
        </div>

        <div class="grid gap-4 md:grid-cols-3">
          <a
            routerLink="/limitaciones"
            class="rounded-2xl border border-outline-variant bg-surface-container-low p-5 transition hover:border-tertiary/40 hover:bg-surface-container"
          >
            <span class="material-symbols-outlined text-2xl text-tertiary">rule</span>
            <h2 class="mt-3 text-base font-bold text-on-surface">Reglas Clínicas y Contraindicaciones</h2>
            <p class="mt-1 text-xs text-on-surface-variant">
              Opera directamente sobre la matriz de contraindicaciones y verifica el motor fail-closed.
            </p>
          </a>

          <div class="rounded-2xl border border-dashed border-outline-variant bg-surface-container-low/60 p-5">
            <span class="material-symbols-outlined text-2xl text-on-surface-variant">manage_accounts</span>
            <h2 class="mt-3 text-base font-bold text-on-surface">CRUD de Usuarios y Roles</h2>
            <p class="mt-1 text-xs text-on-surface-variant">
              Módulo planificado en <span class="font-mono text-primary">HU-030</span> (tabla paginada, estados y cambio de roles).
            </p>
          </div>

          <div class="rounded-2xl border border-dashed border-outline-variant bg-surface-container-low/60 p-5">
            <span class="material-symbols-outlined text-2xl text-on-surface-variant">verified_user</span>
            <h2 class="mt-3 text-base font-bold text-on-surface">Verificación de Entrenadores</h2>
            <p class="mt-1 text-xs text-on-surface-variant">
              Bandeja de validación de certificados planificada en <span class="font-mono text-primary">HU-033</span> / <span class="font-mono text-primary">HU-026</span>.
            </p>
          </div>
        </div>
      }
    </section>
  `,
})
export class AdminDashboardPageComponent implements OnInit {
  private readonly dashboardApi = inject(DashboardApiService);

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly summary = signal<AdminDashboardSummary | null>(null);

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
}

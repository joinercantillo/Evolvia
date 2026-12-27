import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AthleteDashboardSummary } from '../../core/models/dashboard.models';
import { DashboardApiService } from '../../core/services/dashboard-api.service';

@Component({
  selector: 'app-athlete-dashboard-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <section class="mx-auto max-w-6xl space-y-6">
      <header class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span
            class="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary-container px-3 py-1 text-xs font-semibold text-primary"
          >
            <span class="material-symbols-outlined text-sm">sprint</span>
            Portal Atleta
          </span>
          <h1 class="mt-2 text-2xl font-bold text-on-surface sm:text-3xl">
            Hola, {{ summary()?.displayName || 'Atleta EVOLVIA' }}
          </h1>
          <p class="mt-1 text-sm text-on-surface-variant">
            Resumen integral de tu perfil físico, limitaciones activas, programas y recomendaciones IA.
          </p>
        </div>
        <div class="flex flex-wrap gap-2">
          <a
            routerLink="/asistente-ia"
            class="inline-flex items-center gap-2 rounded-xl border border-secondary/40 bg-secondary-container px-4 py-2.5 text-sm font-semibold text-secondary hover:brightness-110"
          >
            <span class="material-symbols-outlined text-lg">smart_toy</span>
            Asistente IA
          </a>
          <a
            routerLink="/emergencia"
            class="inline-flex items-center gap-2 rounded-xl border border-error/50 bg-error-container px-4 py-2.5 text-sm font-semibold text-error hover:brightness-110"
          >
            <span class="material-symbols-outlined text-lg">emergency</span>
            Reportar dolor / emergencia
          </a>
        </div>
      </header>

      @if (error()) {
        <div class="rounded-2xl border border-error/40 bg-error-container p-4 text-sm text-on-error-container">
          {{ error() }}
        </div>
      }

      @if (loading()) {
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          @for (item of [1, 2, 3, 4]; track item) {
            <div class="h-28 animate-pulse rounded-2xl border border-outline-variant bg-surface-container-low"></div>
          }
        </div>
      } @else if (summary(); as data) {
        @if (data.partialFailures.length > 0) {
          <div class="rounded-2xl border border-tertiary/40 bg-tertiary-container p-3.5 text-xs text-tertiary">
            Algunos módulos no respondieron al consolidar el panel: {{ data.partialFailures.join(', ') }}.
          </div>
        }

        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div class="rounded-2xl border border-outline-variant bg-surface-container-low p-5">
            <p class="text-xs font-semibold tracking-wider text-on-surface-variant uppercase">Perfil / IMC</p>
            <p class="mt-2 font-mono text-2xl font-bold text-primary tabular-nums">
              {{ data.bmi ?? '—' }}
            </p>
            <p class="mt-1 text-xs text-on-surface-variant">
              Onboarding: {{ data.onboardingCompleted ? 'Completo' : 'Pendiente' }}
            </p>
          </div>

          <div class="rounded-2xl border border-outline-variant bg-surface-container-low p-5">
            <p class="text-xs font-semibold tracking-wider text-on-surface-variant uppercase">Limitaciones activas</p>
            <p class="mt-2 font-mono text-2xl font-bold tabular-nums" [class]="data.activeLimitationsCount > 0 ? 'text-tertiary' : 'text-secondary'">
              {{ data.activeLimitationsCount }}
            </p>
            <a routerLink="/limitaciones" class="mt-1 inline-block text-xs font-semibold text-primary hover:underline">
              Ver mapa y allowlist →
            </a>
          </div>

          <div class="rounded-2xl border border-outline-variant bg-surface-container-low p-5">
            <p class="text-xs font-semibold tracking-wider text-on-surface-variant uppercase">Programas activos</p>
            <p class="mt-2 font-mono text-2xl font-bold text-on-surface tabular-nums">
              {{ data.activeProgramsCount }} / {{ data.programsCount }}
            </p>
            <a routerLink="/programas" class="mt-1 inline-block text-xs font-semibold text-primary hover:underline">
              Ir a mis programas →
            </a>
          </div>

          <div class="rounded-2xl border border-outline-variant bg-surface-container-low p-5">
            <p class="text-xs font-semibold tracking-wider text-on-surface-variant uppercase">Recomendaciones IA</p>
            <p class="mt-2 font-mono text-2xl font-bold text-secondary tabular-nums">
              {{ data.pendingRecommendationsCount }}
            </p>
            <a routerLink="/recomendaciones" class="mt-1 inline-block text-xs font-semibold text-primary hover:underline">
              Revisar propuestas →
            </a>
          </div>
        </div>

        <div class="grid gap-4 md:grid-cols-3">
          <a
            routerLink="/limitaciones"
            class="rounded-2xl border border-outline-variant bg-surface-container-low p-5 transition hover:border-primary/40 hover:bg-surface-container"
          >
            <span class="material-symbols-outlined text-2xl text-tertiary">healing</span>
            <h2 class="mt-3 text-base font-bold text-on-surface">Limitaciones y Ejercicios Seguros</h2>
            <p class="mt-1 text-xs text-on-surface-variant">
              Declara molestias o lesiones y consulta tu allowlist determinista calculada por el Core.
            </p>
          </a>

          <a
            routerLink="/recomendaciones"
            class="rounded-2xl border border-outline-variant bg-surface-container-low p-5 transition hover:border-primary/40 hover:bg-surface-container"
          >
            <span class="material-symbols-outlined text-2xl text-primary">auto_awesome</span>
            <h2 class="mt-3 text-base font-bold text-on-surface">Rutinas y Recomendaciones IA</h2>
            <p class="mt-1 text-xs text-on-surface-variant">
              Genera propuestas estructuradas sobre ejercicios permitidos y revisa su estado de validación.
            </p>
          </a>

          <a
            routerLink="/mediciones"
            class="rounded-2xl border border-outline-variant bg-surface-container-low p-5 transition hover:border-primary/40 hover:bg-surface-container"
          >
            <span class="material-symbols-outlined text-2xl text-secondary">monitoring</span>
            <h2 class="mt-3 text-base font-bold text-on-surface">Evolución Corporal</h2>
            <p class="mt-1 text-xs text-on-surface-variant">
              Último peso registrado:
              <strong class="font-mono text-on-surface">{{ data.latestWeightKg ? data.latestWeightKg + ' kg' : 'Sin registro' }}</strong>
            </p>
          </a>
        </div>
      }
    </section>
  `,
})
export class AthleteDashboardPageComponent implements OnInit {
  private readonly dashboardApi = inject(DashboardApiService);

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly summary = signal<AthleteDashboardSummary | null>(null);

  ngOnInit(): void {
    this.dashboardApi.getAthleteDashboard().subscribe({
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

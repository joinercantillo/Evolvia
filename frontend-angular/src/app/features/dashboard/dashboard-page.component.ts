import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AUTH_SERVICE } from '../../core/auth/auth.port';
import { TopBarComponent } from '../../shared/components/top-bar/top-bar.component';
import { DEMO_SUMMARY, DEMO_WORKOUTS } from './dashboard.data';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [TopBarComponent],
  template: `
    <div class="page-bg">
      <app-top-bar />
      <main class="container">
        <span class="demo-badge">DASHBOARD DEMO · DATOS FICTICIOS</span>
        <h1>Hola, {{ firstName() }}</h1>
        <p class="lead">Así se sentirá tu espacio personal en EVOLVIA tras iniciar sesión. Las rutinas completas llegarán en futuras historias de usuario.</p>

        <section class="stats" aria-label="Resumen de actividad (demo)">
          <article class="glass glass-panel stat">
            <span class="stat-num">{{ summary.workoutsThisWeek }}/{{ summary.workoutsGoal }}</span>
            <span>Entrenos esta semana</span>
            <div class="progress" role="progressbar" [attr.aria-valuenow]="summary.workoutsThisWeek" aria-valuemin="0" [attr.aria-valuemax]="summary.workoutsGoal" aria-label="Progreso semanal">
              <span [style.width.%]="(summary.workoutsThisWeek / summary.workoutsGoal) * 100"></span>
            </div>
          </article>
          <article class="glass glass-panel stat">
            <span class="stat-num">{{ summary.minutesThisWeek }} min</span><span>Minutos activos</span>
          </article>
          <article class="glass glass-panel stat">
            <span class="stat-num streak"><svg class="flame" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2s1 4-2.5 7C7 10.9 6 12.6 6 15a6 6 0 0 0 12 0c0-1.7-.6-3.2-1.6-4.5-.4 1-1 1.7-2 2.2C14.8 9.9 15 5.3 12 2z"/></svg>{{ summary.streakDays }} días</span><span>Racha actual</span>
          </article>
          <article class="glass glass-panel stat">
            <span class="stat-num">{{ summary.level }}</span><span>Nivel actual</span>
          </article>
        </section>

        <h2>Tus próximos entrenamientos</h2>
        <section class="workouts" aria-label="Tarjetas de entrenamiento demo">
          @for (w of workouts; track w.title) {
            <article class="glass glass-panel workout photo-zoom">
              <img [src]="w.img" [alt]="w.alt" loading="lazy" width="800" height="450" />
              <div class="workout-body">
                <h3>{{ w.title }}</h3>
                <p>{{ w.detail }}</p>
                <p class="hint">{{ w.durationMin }} min · {{ w.level }}</p>
                <button type="button" class="btn btn-ghost btn-sm" disabled aria-disabled="true" title="Disponible en futuras HU">Próximamente</button>
              </div>
            </article>
          }
        </section>

        <div class="actions">
          <button type="button" class="btn btn-primary" (click)="logout()">Cerrar sesión</button>
        </div>
      </main>
    </div>
  `,
  styleUrl: './dashboard-page.css',
})
export class DashboardPageComponent {
  private readonly auth = inject(AUTH_SERVICE);
  private readonly router = inject(Router);

  readonly workouts = DEMO_WORKOUTS;
  readonly summary = DEMO_SUMMARY;
  readonly firstName = computed(() => (this.auth.currentUser()?.fullName ?? 'atleta').split(' ')[0]);

  logout(): void {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
}

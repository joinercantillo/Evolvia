import { Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthApiService } from './core/services/auth-api.service';
import { ProfileApiService } from './core/services/profile-api.service';

export interface NavItem {
  readonly path: string;
  readonly label: string;
  readonly icon: string;
  readonly tone?: 'default' | 'danger';
}

const ATHLETE_NAV: readonly NavItem[] = [
  { path: '/athlete', label: 'Inicio Atleta', icon: 'space_dashboard' },
  { path: '/onboarding', label: 'Onboarding inicial', icon: 'auto_fix_high' },
  { path: '/perfil', label: 'Mi Perfil Físico y Salud', icon: 'person' },
  { path: '/limitaciones', label: 'Limitaciones y Allowlist', icon: 'healing' },
  { path: '/objetivos', label: 'Mis Objetivos', icon: 'track_changes' },
  { path: '/mediciones', label: 'Evolución Corporal', icon: 'monitoring' },
  { path: '/ejercicios', label: 'Catálogo de Ejercicios', icon: 'fitness_center' },
  { path: '/programas', label: 'Programas', icon: 'calendar_month' },
  { path: '/recomendaciones', label: 'Recomendaciones IA', icon: 'auto_awesome' },
  { path: '/asistente-ia', label: 'Asistente IA', icon: 'smart_toy' },
  { path: '/privacidad', label: 'Privacidad y Datos', icon: 'shield_lock' },
  { path: '/emergencia', label: 'Dolor / Emergencia', icon: 'emergency', tone: 'danger' },
];

const TRAINER_NAV: readonly NavItem[] = [
  { path: '/trainer', label: 'Panel Entrenador', icon: 'clinical_notes' },
  { path: '/recomendaciones', label: 'Validación Clínica', icon: 'fact_check' },
  { path: '/limitaciones', label: 'Contraindicaciones', icon: 'gpp_maybe' },
  { path: '/ejercicios', label: 'Catálogo de Ejercicios', icon: 'fitness_center' },
  { path: '/programas', label: 'Programas', icon: 'calendar_month' },
  { path: '/perfil', label: 'Mi Perfil', icon: 'person' },
  { path: '/privacidad', label: 'Privacidad y Datos', icon: 'shield_lock' },
];

const ADMIN_NAV: readonly NavItem[] = [
  { path: '/admin', label: 'Panel Admin', icon: 'admin_panel_settings' },
  { path: '/trainer', label: 'Vista Entrenador', icon: 'clinical_notes' },
  { path: '/athlete', label: 'Vista Atleta', icon: 'space_dashboard' },
  { path: '/limitaciones', label: 'Limitaciones y Matriz', icon: 'gpp_maybe' },
  { path: '/ejercicios', label: 'Catálogo de Ejercicios', icon: 'fitness_center' },
  { path: '/recomendaciones', label: 'Recomendaciones IA', icon: 'auto_awesome' },
  { path: '/programas', label: 'Programas', icon: 'calendar_month' },
  { path: '/asistente-ia', label: 'Asistente IA', icon: 'smart_toy' },
  { path: '/perfil', label: 'Mi Perfil Físico y Salud', icon: 'person' },
  { path: '/objetivos', label: 'Mis Objetivos', icon: 'track_changes' },
  { path: '/mediciones', label: 'Evolución Corporal', icon: 'monitoring' },
  { path: '/privacidad', label: 'Privacidad y Datos', icon: 'shield_lock' },
  { path: '/emergencia', label: 'Dolor / Emergencia', icon: 'emergency', tone: 'danger' },
];

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly profileApi = inject(ProfileApiService);
  readonly authApiService = inject(AuthApiService);
  private readonly router = inject(Router);

  readonly profile = this.profileApi.profileState;
  readonly isAuthRoute = signal(this.isAuthenticationUrl(this.router.url));
  readonly currentRole = computed(() => this.authApiService.getUserRole());
  readonly homeRoute = computed(() => this.authApiService.getDefaultRouteForRole());

  readonly roleLabel = computed(() => {
    const role = this.currentRole();
    if (role === 'ADMIN') return 'Administrador';
    if (role === 'ENTRENADOR') return 'Entrenador';
    return 'Atleta';
  });

  readonly displayName = computed(
    () => this.profile()?.user.name || `${this.roleLabel()} EVOLVIA`,
  );

  readonly initials = computed(() => {
    const parts = this.displayName().trim().split(/\s+/);
    return (parts[0]?.[0] ?? 'E') + (parts[1]?.[0] ?? parts[0]?.[1] ?? 'V');
  });

  readonly navItems = computed<readonly NavItem[]>(() => {
    const role = this.currentRole();
    if (role === 'ADMIN') return ADMIN_NAV;
    if (role === 'ENTRENADOR') return TRAINER_NAV;
    return ATHLETE_NAV;
  });

  constructor() {
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => this.isAuthRoute.set(this.isAuthenticationUrl(event.urlAfterRedirects)));
  }

  private isAuthenticationUrl(url: string): boolean {
    const path = url.split('?')[0];
    return path === '/login' || path === '/register';
  }

  logout(): void {
    this.authApiService.logout().subscribe({
      next: () => void this.router.navigate(['/login']),
      error: () => {
        this.authApiService.clearSession();
        void this.router.navigate(['/login']);
      },
    });
  }
}

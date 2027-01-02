import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthApiService } from './core/services/auth-api.service';
import { ProfileApiService } from './core/services/profile-api.service';

export type ViewportMode = 'mobile' | 'tablet' | 'desktop';

export interface NavItem {
  readonly path: string;
  readonly label: string;
  readonly icon: string;
  readonly tone?: 'default' | 'danger';
}

const ATHLETE_NAV: readonly NavItem[] = [
  { path: '/athlete', label: 'Inicio', icon: 'space_dashboard' },
  { path: '/onboarding', label: 'Configuración inicial', icon: 'auto_fix_high' },
  { path: '/perfil', label: 'Mi Perfil Físico y Salud', icon: 'person' },
  { path: '/limitaciones', label: 'Lesiones y cuidados', icon: 'healing' },
  { path: '/objetivos', label: 'Mis Objetivos', icon: 'track_changes' },
  { path: '/mediciones', label: 'Evolución Corporal', icon: 'monitoring' },
  { path: '/ejercicios', label: 'Catálogo de Ejercicios', icon: 'fitness_center' },
  { path: '/programas', label: 'Programas', icon: 'calendar_month' },
  { path: '/recomendaciones', label: 'Sugerencias IA', icon: 'auto_awesome' },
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
  { path: '/limitaciones', label: 'Reglas de seguridad física', icon: 'gpp_maybe' },
  { path: '/ejercicios', label: 'Catálogo de Ejercicios', icon: 'fitness_center' },
  { path: '/recomendaciones', label: 'Sugerencias IA', icon: 'auto_awesome' },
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
  readonly isEmergencyRoute = signal(this.isEmergencyUrl(this.router.url));
  readonly viewportMode = signal<ViewportMode>(this.detectViewport());
  // Celular y Tablet inician colapsados por defecto; Desktop inicia expandido.
  readonly sidebarCollapsed = signal<boolean>(this.viewportMode() !== 'desktop');

  readonly isMobileBackdropVisible = computed(
    () => this.viewportMode() === 'mobile' && !this.sidebarCollapsed(),
  );

  // El botón en la barra superior solo se muestra en tablet (siempre) y en celular cuando está colapsado.
  readonly showTopBarToggle = computed(() => {
    const mode = this.viewportMode();
    return mode === 'tablet' || (mode === 'mobile' && this.sidebarCollapsed());
  });

  readonly showTopBarEmergencyButton = computed(
    () => this.currentRole() !== 'ENTRENADOR' && !this.isEmergencyRoute(),
  );

  // En celular expandido, el botón de colapso pasa al lado del logotipo dentro del sidebar.
  readonly showMobileSidebarCloseToggle = computed(
    () => this.viewportMode() === 'mobile' && !this.sidebarCollapsed(),
  );

  readonly sidebarClasses = computed(() => {
    const collapsed = this.sidebarCollapsed();
    const mode = this.viewportMode();
    const base =
      'shrink-0 flex flex-col justify-between border-r border-outline-variant bg-surface-dim h-screen overflow-y-auto transition-all duration-200 z-40';

    if (collapsed) {
      const width = mode === 'mobile' ? 'w-16 px-2 py-4' : 'w-[72px] px-2 py-4';
      return `${base} sticky top-0 ${width}`;
    }

    if (mode === 'mobile') {
      return `${base} fixed inset-y-0 left-0 w-60 p-4 shadow-2xl`;
    }

    const expandedWidth = mode === 'tablet' ? 'w-56 p-4' : 'w-64 p-5';
    return `${base} sticky top-0 ${expandedWidth}`;
  });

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
    if (this.profile()?.onboardingCompleted) {
      return ATHLETE_NAV.filter((item) => item.path !== '/onboarding');
    }
    return ATHLETE_NAV;
  });

  constructor() {
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => {
        this.isAuthRoute.set(this.isAuthenticationUrl(event.urlAfterRedirects));
        this.isEmergencyRoute.set(this.isEmergencyUrl(event.urlAfterRedirects));
        if (this.viewportMode() === 'mobile' && !this.sidebarCollapsed()) {
          this.sidebarCollapsed.set(true);
        }
      });
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    const next = this.detectViewport();
    const prev = this.viewportMode();
    if (next !== prev) {
      this.viewportMode.set(next);
      this.sidebarCollapsed.set(next !== 'desktop');
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.viewportMode() !== 'desktop' && !this.sidebarCollapsed()) {
      this.sidebarCollapsed.set(true);
    }
  }

  toggleSidebar(): void {
    if (this.viewportMode() === 'desktop') return;
    this.sidebarCollapsed.update((collapsed) => !collapsed);
  }

  collapseSidebar(): void {
    this.sidebarCollapsed.set(true);
  }

  onNavClick(): void {
    if (this.viewportMode() === 'mobile') {
      this.sidebarCollapsed.set(true);
    }
  }

  private detectViewport(): ViewportMode {
    if (typeof window === 'undefined') {
      return 'desktop';
    }
    const width = window.innerWidth;
    if (width < 768) return 'mobile';
    if (width < 1024) return 'tablet';
    return 'desktop';
  }

  private isAuthenticationUrl(url: string): boolean {
    const path = url.split('?')[0];
    return path === '/login' || path === '/register';
  }

  private isEmergencyUrl(url: string): boolean {
    const path = url.split('?')[0];
    return path === '/emergencia';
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

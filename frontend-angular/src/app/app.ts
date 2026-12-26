import { Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { ProfileApiService } from './core/services/profile-api.service';
import { AuthApiService } from './core/services/auth-api.service';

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
  readonly displayName = computed(() => this.profile()?.user.name || 'Atleta EVOLVIA');
  readonly initials = computed(() => {
    const parts = this.displayName().trim().split(/\s+/);
    return (parts[0]?.[0] ?? 'E') + (parts[1]?.[0] ?? parts[0]?.[1] ?? 'V');
  });

  readonly navItems = [
    { path: '/onboarding', label: 'Onboarding inicial', icon: 'auto_fix_high' },
    { path: '/perfil', label: 'Mi Perfil Físico y Salud', icon: 'person' },
    { path: '/objetivos', label: 'Mis Objetivos', icon: 'track_changes' },
    { path: '/mediciones', label: 'Evolución Corporal', icon: 'monitoring' },
    { path: '/ejercicios', label: 'Catálogo de Ejercicios', icon: 'fitness_center' },
    { path: '/programas', label: 'Programas', icon: 'calendar_month' },
    { path: '/privacidad', label: 'Privacidad y Datos', icon: 'shield_lock' },
  ] as const;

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

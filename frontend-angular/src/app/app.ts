import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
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
  readonly displayName = computed(() => this.profile()?.user.name || 'Atleta EVOLVIA');
  readonly initials = computed(() => {
    const parts = this.displayName().trim().split(/\s+/);
    return (parts[0]?.[0] ?? 'E') + (parts[1]?.[0] ?? parts[0]?.[1] ?? 'V');
  });

  readonly navItems = [
    { path: '/onboarding', label: 'Onboarding inicial', icon: 'auto_fix_high' },
    { path: '/perfil', label: 'Mi Perfil Físico y Salud', icon: 'person' },
    { path: '/objetivos', label: 'Mis Objetivos', icon: 'track_changes' },
  ] as const;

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

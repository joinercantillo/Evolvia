import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ProfileApiService } from './core/services/profile-api.service';

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly profileApi = inject(ProfileApiService);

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
}

import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AUTH_SERVICE } from '../../../core/auth/auth.port';

@Component({
  selector: 'app-top-bar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  template: `
    <header class="topbar glass">
      <a routerLink="/" class="logo" aria-label="EVOLVIA - Ir al inicio">
        <span class="logo-mark" aria-hidden="true">E</span> EVOLVIA
      </a>
      <nav class="nav" aria-label="Navegación principal">
        <a routerLink="/" routerLinkActive="active-link" [routerLinkActiveOptions]="{ exact: true }">Inicio</a>
        @if (auth.isAuthenticated()) {
          <a routerLink="/dashboard" routerLinkActive="active-link">Mi entrenamiento</a>
          <span class="user-name">Hola, {{ auth.currentUser()?.fullName }}</span>
          <button type="button" class="btn btn-ghost btn-sm" (click)="logout()">Cerrar sesión</button>
        } @else {
          <a routerLink="/login" routerLinkActive="active-link">Iniciar sesión</a>
          <a routerLink="/register" routerLinkActive="active-link" class="btn btn-primary btn-sm">Crear cuenta</a>
        }
      </nav>
    </header>
  `,
  styleUrl: './top-bar.css',
})
export class TopBarComponent {
  readonly auth = inject(AUTH_SERVICE);
  private readonly router = inject(Router);

  logout(): void {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
}

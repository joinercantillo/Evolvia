import { Routes } from '@angular/router';
import { HomePageComponent } from './features/home/home-page.component';
import { LoginPageComponent } from './features/auth/login/login-page.component';
import { RegisterPageComponent } from './features/auth/register/register-page.component';
import { DashboardPageComponent } from './features/dashboard/dashboard-page.component';
import { authGuard, guestGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: '', component: HomePageComponent, title: 'EVOLVIA — Inicio' },
  { path: 'login', component: LoginPageComponent, canActivate: [guestGuard], title: 'EVOLVIA — Iniciar sesión' },
  { path: 'register', component: RegisterPageComponent, canActivate: [guestGuard], title: 'EVOLVIA — Crear cuenta' },
  { path: 'dashboard', component: DashboardPageComponent, canActivate: [authGuard], title: 'EVOLVIA — Mi entrenamiento' },
  { path: '**', redirectTo: '' },
];

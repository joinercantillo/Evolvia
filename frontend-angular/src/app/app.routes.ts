import { Routes } from '@angular/router';
import { ObjectivesPageComponent } from './features/profile/objectives/objectives-page.component';
import { OnboardingWizardComponent } from './features/profile/onboarding-wizard/onboarding-wizard.component';
import { ProfileEditComponent } from './features/profile/profile-edit/profile-edit.component';
import { LoginComponent } from './features/auth/login/login.component';
import { RegisterComponent } from './features/auth/register/register.component';
import { authGuard } from './core/guards/auth.guard';
import { PrivacyPageComponent } from './features/privacy/privacy-page.component';
import { EmergencyReportComponent } from './features/emergency/emergency-report.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent, title: 'EvolvIA - Iniciar sesión' },
  { path: 'register', component: RegisterComponent, title: 'EvolvIA - Registrarse' },
  { path: '', redirectTo: 'onboarding', pathMatch: 'full' },
  {
    path: 'onboarding',
    component: OnboardingWizardComponent,
    title: 'EvolvIA — Onboarding inicial',
    canActivate: [authGuard],
  },
  {
    path: 'perfil',
    component: ProfileEditComponent,
    title: 'EvolvIA — Mi Perfil Físico y Salud',
    canActivate: [authGuard],
  },
  {
    path: 'objetivos',
    component: ObjectivesPageComponent,
    title: 'EvolvIA — Mis Objetivos',
    canActivate: [authGuard],
  },
  {
    path: 'mediciones',
    loadComponent: () =>
      import('./features/measurements/measurements-page.component').then(
        (m) => m.MeasurementsPageComponent,
      ),
    title: 'EvolvIA — Evolución Corporal',
    canActivate: [authGuard],
  },
  {
    path: 'ejercicios',
    loadComponent: () =>
      import('./features/exercises/exercise-catalog-page.component').then(
        (m) => m.ExerciseCatalogPageComponent,
      ),
    title: 'EvolvIA — Catálogo de Ejercicios',
    canActivate: [authGuard],
  },
  {
    path: 'programas',
    loadComponent: () =>
      import('./features/workouts/workouts-page.component').then(
        (m) => m.WorkoutsPageComponent,
      ),
    title: 'EvolvIA — Programas de Entrenamiento',
    canActivate: [authGuard],
  },
  {
    path: 'privacidad',
    component: PrivacyPageComponent,
    title: 'EvolvIA — Privacidad y Datos',
    canActivate: [authGuard],
  },
  {
    path: 'emergencia',
    component: EmergencyReportComponent,
    title: 'EvolvIA — Reportar dolor o emergencia',
    canActivate: [authGuard],
  },
  { path: '**', redirectTo: 'login' },
];

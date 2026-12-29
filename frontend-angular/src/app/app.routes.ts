import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';
import { LoginComponent } from './features/auth/login/login.component';
import { RegisterComponent } from './features/auth/register/register.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent, title: 'EvolvIA - Iniciar sesión' },
  { path: 'register', component: RegisterComponent, title: 'EvolvIA - Registrarse' },
  { path: '', redirectTo: 'athlete', pathMatch: 'full' },
  {
    path: 'athlete',
    loadComponent: () =>
      import('./features/athlete/athlete-dashboard-page.component').then(
        (m) => m.AthleteDashboardPageComponent,
      ),
    title: 'EvolvIA — Portal Atleta',
    canActivate: [roleGuard(['ATLETA', 'ADMIN'])],
  },
  {
    path: 'trainer',
    loadComponent: () =>
      import('./features/trainer/trainer-dashboard-page.component').then(
        (m) => m.TrainerDashboardPageComponent,
      ),
    title: 'EvolvIA — Portal Entrenador',
    canActivate: [roleGuard(['ENTRENADOR', 'ADMIN'])],
  },
  {
    path: 'admin',
    loadComponent: () =>
      import('./features/admin/admin-dashboard-page.component').then(
        (m) => m.AdminDashboardPageComponent,
      ),
    title: 'EvolvIA — Portal Administrador',
    canActivate: [roleGuard(['ADMIN'])],
  },
  {
    path: 'onboarding',
    loadComponent: () =>
      import('./features/profile/onboarding-wizard/onboarding-wizard.component').then(
        (m) => m.OnboardingWizardComponent,
      ),
    title: 'EvolvIA — Onboarding inicial',
    canActivate: [roleGuard(['ATLETA', 'ADMIN'])],
  },
  {
    path: 'perfil',
    loadComponent: () =>
      import('./features/profile/profile-edit/profile-edit.component').then(
        (m) => m.ProfileEditComponent,
      ),
    title: 'EvolvIA — Mi Perfil Físico y Salud',
    canActivate: [authGuard],
  },
  {
    path: 'limitaciones',
    loadComponent: () =>
      import('./features/limitations/limitations-page.component').then(
        (m) => m.LimitationsPageComponent,
      ),
    title: 'EvolvIA — Limitaciones y Contraindicaciones',
    canActivate: [authGuard],
  },
  {
    path: 'objetivos',
    loadComponent: () =>
      import('./features/profile/objectives/objectives-page.component').then(
        (m) => m.ObjectivesPageComponent,
      ),
    title: 'EvolvIA — Mis Objetivos',
    canActivate: [roleGuard(['ATLETA', 'ADMIN'])],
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
    path: 'recomendaciones',
    loadComponent: () =>
      import('./features/recommendations/recommendations-page.component').then(
        (m) => m.RecommendationsPageComponent,
      ),
    title: 'EvolvIA — Recomendaciones IA y Validación',
    canActivate: [authGuard],
  },
  {
    path: 'asistente-ia',
    loadComponent: () =>
      import('./features/ai-assistant/ai-assistant-page.component').then(
        (m) => m.AiAssistantPageComponent,
      ),
    title: 'EvolvIA — Asistente IA',
    canActivate: [roleGuard(['ATLETA', 'ADMIN'])],
  },
  {
    path: 'privacidad',
    loadComponent: () =>
      import('./features/privacy/privacy-page.component').then(
        (m) => m.PrivacyPageComponent,
      ),
    title: 'EvolvIA — Privacidad y Datos',
    canActivate: [authGuard],
  },
  {
    path: 'emergencia',
    loadComponent: () =>
      import('./features/emergency/emergency-report.component').then(
        (m) => m.EmergencyReportComponent,
      ),
    title: 'EvolvIA — Reportar dolor o emergencia',
    canActivate: [authGuard],
  },
  { path: '**', redirectTo: 'login' },
];

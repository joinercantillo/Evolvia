import { Routes } from '@angular/router';
import { ObjectivesPageComponent } from './features/profile/objectives/objectives-page.component';
import { OnboardingWizardComponent } from './features/profile/onboarding-wizard/onboarding-wizard.component';
import { ProfileEditComponent } from './features/profile/profile-edit/profile-edit.component';

export const routes: Routes = [
  { path: '', redirectTo: 'onboarding', pathMatch: 'full' },
  {
    path: 'onboarding',
    component: OnboardingWizardComponent,
    title: 'EvolvIA — Onboarding inicial',
  },
  {
    path: 'perfil',
    component: ProfileEditComponent,
    title: 'EvolvIA — Mi Perfil Físico y Salud',
  },
  {
    path: 'objetivos',
    component: ObjectivesPageComponent,
    title: 'EvolvIA — Mis Objetivos',
  },
  { path: '**', redirectTo: 'onboarding' },
];

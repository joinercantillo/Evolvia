import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AUTH_SERVICE } from '../../../core/auth/auth.port';
import { PasswordFieldComponent } from '../../../shared/components/password-field/password-field.component';
import { TopBarComponent } from '../../../shared/components/top-bar/top-bar.component';
import { fieldErrors } from '../../../shared/validators/form-errors';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, PasswordFieldComponent, TopBarComponent],
  template: `
    <div class="page-bg">
      <app-top-bar />
      <main class="auth-wrap">
        <section class="glass glass-panel auth-card" aria-labelledby="login-title">
          <span class="ripples" aria-hidden="true"><span class="ripple"></span><span class="ripple"></span><span class="ripple"></span></span>
          <span class="demo-badge">MODO DEMO · SIN BACKEND</span>
          <h1 id="login-title">Iniciar sesión</h1>
          <p class="hint">Usa <strong>demo@evolvia.demo</strong> con cualquier contraseña de 8+ caracteres, o la cuenta que registres en esta sesión.</p>

          @if (errorMessage()) {
            <p class="alert alert-error" role="alert">{{ errorMessage() }}</p>
          }
          @if (infoMessage()) {
            <p class="alert alert-info" role="status">{{ infoMessage() }}</p>
          }

          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <div class="field">
              <label for="email">Email</label>
              <input
                id="email" type="email" formControlName="email" autocomplete="email"
                placeholder="tu@correo.com" class="input"
                [class.invalid]="emailErrors().length > 0"
                [attr.aria-invalid]="emailErrors().length ? 'true' : null"
                aria-describedby="email-help"
              />
              <p class="hint" id="email-help">Introduce el email de tu cuenta demo.</p>
              @for (msg of emailErrors(); track msg) { <p class="error" role="alert">{{ msg }}</p> }
            </div>

            <app-password-field
              fieldId="password"
              label="Contraseña"
              autocomplete="current-password"
              placeholder="Tu contraseña"
              [control]="form.controls.password"
              [errors]="passwordErrors()"
            />

            <button type="submit" class="btn btn-primary submit" [disabled]="loading()">
              @if (loading()) { <span class="spinner" aria-hidden="true"></span> Ingresando… }
              @else { Iniciar sesión }
            </button>
          </form>

          <div class="links">
            <button type="button" class="link-btn" (click)="recover()">¿Olvidaste tu contraseña?</button>
            <p>¿Aún no tienes cuenta? <a routerLink="/register">Crear una cuenta</a></p>
          </div>
        </section>
      </main>
    </div>
  `,
  styleUrl: './login-page.css',
})
export class LoginPageComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AUTH_SERVICE);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly submitted = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly infoMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  emailErrors(): string[] {
    return fieldErrors(this.form.controls.email, {
      required: 'El email es obligatorio.',
      email: 'Escribe un email válido (ej. nombre@correo.com).',
    }, this.submitted());
  }

  passwordErrors(): string[] {
    return fieldErrors(this.form.controls.password, {
      required: 'La contraseña es obligatoria.',
      minlength: 'La contraseña demo debe tener al menos 8 caracteres.',
    }, this.submitted());
  }

  /** Interfaz visual únicamente: la recuperación real dependerá del BFF. */
  recover(): void {
    this.infoMessage.set('Recuperación de contraseña no disponible en la demo HU-004: se activará con el BFF NestJS (sin backend por ahora).');
  }

  submit(): void {
    this.submitted.set(true);
    this.infoMessage.set(null);
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.loading.set(true);
    this.errorMessage.set(null);
    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => void this.router.navigate(['/dashboard']),
      error: (err: Error) => {
        this.errorMessage.set(err.message);
        this.loading.set(false);
      },
    });
  }
}

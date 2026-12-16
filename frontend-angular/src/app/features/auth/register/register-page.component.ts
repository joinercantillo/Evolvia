import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AUTH_SERVICE } from '../../../core/auth/auth.port';
import { PasswordFieldComponent } from '../../../shared/components/password-field/password-field.component';
import { TopBarComponent } from '../../../shared/components/top-bar/top-bar.component';
import { fieldErrors } from '../../../shared/validators/form-errors';
import {
  MINIMUM_AGE,
  birthDateValidator,
  getPasswordScore,
  passwordMatchValidator,
  passwordStrengthValidator,
} from '../../../shared/validators/auth.validators';

@Component({
  selector: 'app-register-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, PasswordFieldComponent, TopBarComponent],
  template: `
    <div class="page-bg">
      <app-top-bar />
      <main class="auth-wrap">
        <section class="glass glass-panel auth-card" aria-labelledby="register-title">
          <span class="ripples" aria-hidden="true"><span class="ripple"></span><span class="ripple"></span><span class="ripple"></span></span>
          <span class="demo-badge">MODO DEMO · SIN BACKEND</span>
          <h1 id="register-title">Crear cuenta</h1>
          <p class="hint">Registro ficticio en memoria: tu contraseña nunca se guarda (ni en localStorage ni en archivos).</p>

          @if (success()) {
            <p class="alert alert-success" role="status">
              Cuenta demo creada. Ya estás dentro: ve a tu dashboard de demostración.
            </p>
            <a routerLink="/dashboard" class="btn btn-primary submit">Ir a mi dashboard</a>
          } @else {
            @if (errorMessage()) {
              <p class="alert alert-error" role="alert">{{ errorMessage() }}</p>
            }
            <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
              <div class="field">
                <label for="fullName">Nombre completo</label>
                <input id="fullName" type="text" formControlName="fullName" autocomplete="name"
                  placeholder="Ej. María López" class="input"
                  [class.invalid]="fullNameErrors().length > 0"
                  [attr.aria-invalid]="fullNameErrors().length ? 'true' : null" />
                @for (msg of fullNameErrors(); track msg) { <p class="error" role="alert">{{ msg }}</p> }
              </div>

              <div class="field">
                <label for="email">Email</label>
                <input id="email" type="email" formControlName="email" autocomplete="email"
                  placeholder="tu@correo.com" class="input"
                  [class.invalid]="emailErrors().length > 0"
                  [attr.aria-invalid]="emailErrors().length ? 'true' : null" />
                @for (msg of emailErrors(); track msg) { <p class="error" role="alert">{{ msg }}</p> }
              </div>

              <app-password-field
                fieldId="password" label="Contraseña" autocomplete="new-password"
                placeholder="Mín. 8 caracteres, con mayúscula, minúscula y número"
                hint="Usa al menos 8 caracteres, una mayúscula, una minúscula y un número."
                [control]="form.controls.password" [errors]="passwordErrors()" />

              <div class="strength" aria-label="Fortaleza de la contraseña">
                <div class="strength-bar">
                  @for (i of [1,2,3,4]; track i) {
                    <span [class.filled]="passwordScore() >= i" [class.weak]="passwordScore() === 1"></span>
                  }
                </div>
                <span>{{ strengthLabel() }}</span>
              </div>

              <app-password-field
                fieldId="confirmPassword" label="Confirmar contraseña" autocomplete="new-password"
                placeholder="Repite tu contraseña"
                [control]="form.controls.confirmPassword" [errors]="confirmErrors()" />

              <div class="field">
                <label for="birthDate">Fecha de nacimiento</label>
                <input id="birthDate" type="date" formControlName="birthDate" class="input"
                  [class.invalid]="birthDateErrors().length > 0"
                  [attr.aria-invalid]="birthDateErrors().length ? 'true' : null" />
                @for (msg of birthDateErrors(); track msg) { <p class="error" role="alert">{{ msg }}</p> }
              </div>

              <button type="submit" class="btn btn-primary submit" [disabled]="loading() || form.invalid">
                @if (loading()) { <span class="spinner" aria-hidden="true"></span> Creando cuenta… }
                @else { Crear cuenta }
              </button>
              <p class="hint center">El botón se habilita cuando el formulario no tenga errores.</p>
            </form>
          }

          <p class="links">¿Ya tienes cuenta? <a routerLink="/login">Iniciar sesión</a></p>
        </section>
      </main>
    </div>
  `,
  styleUrl: './register-page.css',
})
export class RegisterPageComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AUTH_SERVICE);

  readonly loading = signal(false);
  readonly success = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly minAge = MINIMUM_AGE;

  readonly form = this.fb.nonNullable.group(
    {
      fullName: ['', [Validators.required, Validators.minLength(3)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, passwordStrengthValidator]],
      confirmPassword: ['', [Validators.required]],
      birthDate: ['', [Validators.required, birthDateValidator()]],
    },
    { validators: passwordMatchValidator('password', 'confirmPassword') },
  );

  /** valueChanges -> señal: así la barra de fortaleza reacciona al teclear. */
  private readonly passwordValue = toSignal(this.form.controls.password.valueChanges, { initialValue: '' });
  readonly passwordScore = computed(() => getPasswordScore(this.passwordValue() ?? ''));
  readonly strengthLabel = computed(() => {
    const s = this.passwordScore();
    return ['', 'Débil', 'Básica', 'Buena', 'Fuerte'][s] + (s ? ` (${s}/4)` : 'Introduce una contraseña');
  });

  fullNameErrors(): string[] {
    return fieldErrors(this.form.controls.fullName, {
      required: 'El nombre completo es obligatorio.',
      minlength: 'Escribe tu nombre completo (mín. 3 caracteres).',
    });
  }
  emailErrors(): string[] {
    return fieldErrors(this.form.controls.email, {
      required: 'El email es obligatorio.',
      email: 'Escribe un email válido (ej. nombre@correo.com).',
    });
  }
  passwordErrors(): string[] {
    return fieldErrors(this.form.controls.password, {
      required: 'La contraseña es obligatoria.',
      tooShort: 'Debe tener al menos 8 caracteres.',
      missingLower: 'Incluye al menos una minúscula.',
      missingUpper: 'Incluye al menos una mayúscula.',
      missingNumber: 'Incluye al menos un número.',
    });
  }
  confirmErrors(): string[] {
    const own = fieldErrors(this.form.controls.confirmPassword, {
      required: 'Confirma tu contraseña.',
    });
    const mismatch = this.form.hasError('passwordMismatch') && this.form.controls.confirmPassword.touched
      ? ['Las contraseñas no coinciden.']
      : [];
    return [...mismatch, ...own];
  }
  birthDateErrors(): string[] {
    return fieldErrors(this.form.controls.birthDate, {
      required: 'La fecha de nacimiento es obligatoria.',
      invalidDate: 'Introduce una fecha válida.',
      futureDate: 'La fecha no puede ser futura.',
      minAge: `Debes tener al menos ${this.minAge} años (configurable).`,
    });
  }

  submit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.loading.set(true);
    this.errorMessage.set(null);
    const { fullName, email, password, birthDate } = this.form.getRawValue();
    this.auth.register({ fullName, email, password, birthDate }).subscribe({
      next: () => {
        this.loading.set(false);
        this.success.set(true); // confirmación visual demo; el dashboard está protegido por guard
        this.form.reset();
      },
      error: (err: Error) => {
        this.errorMessage.set(err.message);
        this.loading.set(false);
      },
      complete: () => this.loading.set(false),
    });
  }
}

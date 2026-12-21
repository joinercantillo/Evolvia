import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthRole, RegisterRequest } from '../../../core/models/auth.models';
import { AuthApiService } from '../../../core/services/auth-api.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './register.component.html',
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authApi = inject(AuthApiService);

  readonly isSubmitting = signal(false);
  readonly showPassword = signal(false);
  readonly showConfirmPassword = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);

  readonly form = this.fb.group(
    {
      name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
      password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
      confirmPassword: ['', [Validators.required]],
      birthDate: [''],
      role: ['ATLETA' as AuthRole, [Validators.required]],
    },
    { validators: passwordsMatchValidator },
  );

  togglePassword(): void {
    this.showPassword.update((visible) => !visible);
  }

  toggleConfirmPassword(): void {
    this.showConfirmPassword.update((visible) => !visible);
  }

  setRole(role: AuthRole): void {
    this.form.controls.role.setValue(role);
  }

  submit(): void {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    const payload: RegisterRequest = {
      name: (this.form.controls.name.value ?? '').trim(),
      email: (this.form.controls.email.value ?? '').trim(),
      password: this.form.controls.password.value ?? '',
      role: this.form.controls.role.value ?? 'ATLETA',
    };
    const birthDate = this.form.controls.birthDate.value?.trim();
    if (birthDate) payload.birthDate = birthDate;

    this.isSubmitting.set(true);
    this.authApi.register(payload).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.successMessage.set('Cuenta creada correctamente. Ya puedes iniciar sesión.');
      },
      error: (error: Error) => {
        this.isSubmitting.set(false);
        if (error.message === 'No fue posible completar el registro') {
          this.errorMessage.set('Ya existe una cuenta con esos datos.');
        } else if (error.message === 'Datos inválidos') {
          this.errorMessage.set('Los datos proporcionados no son válidos. Revisa los campos.');
        } else if (error.message === 'Servicio de identidad no disponible') {
          this.errorMessage.set('El servicio no está disponible ahora. Inténtalo de nuevo.');
        } else {
          this.errorMessage.set(error.message || 'No pudimos crear la cuenta. Inténtalo de nuevo.');
        }
      },
    });
  }
}

export function passwordsMatchValidator(control: AbstractControl): ValidationErrors | null {
  const password = control.get('password')?.value;
  const confirmPassword = control.get('confirmPassword')?.value;
  return password === confirmPassword ? null : { passwordMismatch: true };
}

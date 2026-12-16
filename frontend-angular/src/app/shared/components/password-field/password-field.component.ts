import { Component, Input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

/**
 * Campo de contraseña reutilizable: etiqueta, input, botón mostrar/ocultar,
 * ayuda y mensajes de error accesibles. Lo usan Login y Register.
 */
@Component({
  selector: 'app-password-field',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <div class="field">
      <label [for]="fieldId">{{ label }}</label>
      <div class="password-wrap">
        <input
          [id]="fieldId"
          [type]="visible() ? 'text' : 'password'"
          [formControl]="control"
          [autocomplete]="autocomplete"
          [placeholder]="placeholder"
          [attr.aria-invalid]="errors.length ? 'true' : null"
          [attr.aria-describedby]="fieldId + '-help'"
          class="input"
          [class.invalid]="errors.length > 0"
        />
        <button
          type="button"
          class="toggle"
          (click)="visible.set(!visible())"
          [attr.aria-pressed]="visible()"
          [attr.aria-label]="visible() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
        >
          @if (visible()) {
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
            <span>Ocultar</span>
          } @else {
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            <span>Mostrar</span>
          }
        </button>
      </div>
      @if (hint) {
        <p class="hint" [id]="fieldId + '-help'">{{ hint }}</p>
      }
      @for (msg of errors; track msg) {
        <p class="error" role="alert">{{ msg }}</p>
      }
    </div>
  `,
  styleUrl: './password-field.css',
})
export class PasswordFieldComponent {
  @Input() fieldId = 'password';
  @Input() label = 'Contraseña';
  @Input() placeholder = '';
  @Input() hint = '';
  @Input() autocomplete = 'off';
  @Input({ required: true }) control!: FormControl<string>;
  @Input() errors: string[] = [];

  readonly visible = signal(false);
}

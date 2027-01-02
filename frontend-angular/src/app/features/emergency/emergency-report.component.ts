import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  EmergencyCreateRequest,
  EmergencyProtocol,
  EmergencyReportResult,
  EmergencyType,
} from '../../core/models/emergency.models';
import { EmergencyApiService } from '../../core/services/emergency-api.service';
import { UiLabelPipe } from '../../shared/pipes/ui-label.pipe';

@Component({
  selector: 'app-emergency-report',
  standalone: true,
  imports: [CommonModule, FormsModule, UiLabelPipe],
  template: `
    <section class="mx-auto max-w-3xl space-y-5">
      <header>
        <span
          class="inline-flex items-center gap-1.5 rounded-full border border-error/50 bg-error-container px-3 py-1 text-xs font-semibold text-error"
        >
          <span class="material-symbols-outlined text-sm">emergency</span>
          Atención inmediata · Seguridad física
        </span>
        <h1 class="mt-2 text-2xl font-bold text-on-surface sm:text-3xl">
          ¿Sientes dolor o necesitas ayuda?
        </h1>
        <p class="mt-1 text-sm text-on-surface-variant">
          Si sientes dolor agudo o una emergencia durante el entrenamiento, detén el ejercicio de inmediato.
          Tu reporte se atiende de forma prioritaria y directa, sin respuestas automáticas de IA.
        </p>
      </header>

      @if (!submitting()) {
        <div class="space-y-5 rounded-2xl border border-outline-variant bg-surface-container-low p-6">
          <div class="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              (click)="selectType('DOLORE')"
              [class]="
                selectedType() === 'DOLORE'
                  ? 'flex items-center gap-3 rounded-xl border-2 border-tertiary bg-tertiary-container p-4 text-left text-sm font-bold text-tertiary transition'
                  : 'flex items-center gap-3 rounded-xl border border-outline-variant bg-surface p-4 text-left text-sm font-semibold text-on-surface transition hover:bg-surface-container'
              "
            >
              <span class="material-symbols-outlined text-2xl text-tertiary">warning</span>
              <div>
                <p>Dolor durante el entrenamiento</p>
                <p class="mt-0.5 text-xs font-normal text-on-surface-variant">
                  Molestia aguda o punzada articular/muscular
                </p>
              </div>
            </button>

            <button
              type="button"
              (click)="selectType('EMERGENCIA')"
              [class]="
                selectedType() === 'EMERGENCIA'
                  ? 'flex items-center gap-3 rounded-xl border-2 border-error bg-error-container p-4 text-left text-sm font-bold text-error transition'
                  : 'flex items-center gap-3 rounded-xl border border-outline-variant bg-surface p-4 text-left text-sm font-semibold text-on-surface transition hover:bg-surface-container'
              "
            >
              <span class="material-symbols-outlined text-2xl text-error">emergency_home</span>
              <div>
                <p>Emergencia</p>
                <p class="mt-0.5 text-xs font-normal text-on-surface-variant">
                  Mareo intenso, lesión grave o señal de alarma
                </p>
              </div>
            </button>
          </div>

          @if (sessionId()) {
            <div class="rounded-xl border border-tertiary/40 bg-tertiary-container p-3.5 text-xs text-tertiary">
              <p><strong>Sesión activa:</strong> #{{ sessionId() }}</p>
              <p class="mt-1">Al reportar, la sesión se pausará y los temporizadores se detendrán.</p>
            </div>
          }

          @if (protocol(); as proto) {
            <div class="rounded-xl border border-outline-variant bg-surface p-4 space-y-2.5">
              <h2 class="text-sm font-bold text-on-surface">{{ proto.title }}</h2>
              <p class="text-xs text-on-surface-variant">{{ proto.message }}</p>
              <ul class="list-disc space-y-1 pl-5 text-xs text-on-surface">
                @for (step of proto.steps; track step) {
                  <li>{{ step }}</li>
                }
              </ul>
              @if (proto.contactEmergencyServices) {
                <p class="rounded-lg border border-error/45 bg-error-container p-2.5 text-xs font-semibold text-on-error-container">
                  Ante señales de alarma, contacta los servicios de emergencia locales de inmediato.
                </p>
              }
              @if (proto.trainerMayNotRespond) {
                <p class="text-xs font-semibold text-tertiary">
                  El entrenador podría no estar disponible en este instante; no demores la búsqueda de ayuda urgente.
                </p>
              }
            </div>
          }

          <button
            type="button"
            [disabled]="!selectedType() || submitting()"
            (click)="submitReport()"
            class="w-full rounded-xl bg-error px-4 py-3.5 text-sm font-bold text-on-surface transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
          >
            @if (submitting()) {
              Enviando reporte...
            } @else if (selectedType() === 'EMERGENCIA') {
              Reportar Emergencia
            } @else if (selectedType() === 'DOLORE') {
              Reportar Dolor
            } @else {
              Selecciona el tipo de reporte
            }
          </button>

          @if (!selectedType()) {
            <p class="text-center text-xs text-on-surface-variant">
              Selecciona el tipo de reporte para activar el envío.
            </p>
          }
        </div>
      }

      @if (result(); as res) {
        <div class="space-y-3 rounded-2xl border border-primary/45 bg-surface-container-low p-6">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h2 class="text-lg font-bold" [class]="res.trainerMayNotRespond ? 'text-tertiary' : 'text-primary'">
                Reporte recibido
              </h2>
              <p class="text-[11px] text-on-surface-variant">Referencia #{{ res.eventId }}</p>
            </div>
            <span class="rounded-full border border-outline-variant bg-surface px-3 py-1 text-xs font-semibold text-secondary">
              {{ res.deliveryStatus | uiLabel:'deliveryStatus' }}
            </span>
          </div>
          <p class="text-xs text-on-surface-variant">
            Estado: <strong class="text-on-surface">{{ res.status | uiLabel:'status' }}</strong>
          </p>
          <p class="text-sm text-on-surface">{{ res.message }}</p>

          @if (res.protocol) {
            <div class="rounded-xl border border-outline-variant bg-surface p-4 text-xs">
              <h3 class="font-bold text-on-surface">Qué hacer ahora</h3>
              <p class="mt-1 text-on-surface-variant">{{ res.protocol.message }}</p>
              <ul class="mt-2 list-disc space-y-1 pl-5 text-on-surface">
                @for (step of res.protocol.steps; track step) {
                  <li>{{ step }}</li>
                }
              </ul>
            </div>
          }

          <button
            type="button"
            (click)="clearResult()"
            class="rounded-xl border border-outline-variant px-4 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container"
          >
            Cerrar resumen
          </button>
        </div>
      }

      @if (error()) {
        <div class="flex items-center justify-between gap-3 rounded-xl border border-error/50 bg-error-container p-3.5 text-sm text-on-error-container">
          <span>{{ error() }}</span>
          <button
            type="button"
            (click)="clearError()"
            class="rounded-lg border border-error/40 px-2.5 py-1 text-xs font-semibold text-error hover:bg-surface"
          >
            Descartar
          </button>
        </div>
      }
    </section>
  `,
})
export class EmergencyReportComponent {
  private readonly emergencyApi = inject(EmergencyApiService);
  private readonly router = inject(Router);

  readonly selectedType = signal<EmergencyType | null>(null);
  readonly sessionId = signal<number | null>(null);
  readonly submitting = signal(false);
  readonly result = signal<EmergencyReportResult | null>(null);
  readonly error = signal<string | null>(null);
  readonly protocol = signal<EmergencyProtocol | null>(null);

  constructor() {
    void this.loadProtocol();
    const nav = this.router.getCurrentNavigation();
    const sessionParam = nav?.extras.state?.['sessionId'];
    if (sessionParam) {
      this.sessionId.set(Number(sessionParam));
    }
  }

  selectType(type: EmergencyType) {
    this.selectedType.set(type);
    this.clearError();
  }

  async loadProtocol() {
    try {
      const p = await firstValueFrom(this.emergencyApi.getStaticProtocol());
      this.protocol.set(p ?? null);
    } catch {
      // Protocolo opcional: si falla, se muestra sin él
    }
  }

  async submitReport() {
    const type = this.selectedType();
    if (!type) return;
    this.submitting.set(true);
    this.clearError();

    const payload: EmergencyCreateRequest = {
      type,
      sessionId: this.sessionId() ?? undefined,
      idempotencyKey: `emergency:${crypto.randomUUID?.() ?? Date.now()}`,
    };

    try {
      const res = await firstValueFrom(this.emergencyApi.reportEmergency(payload));
      if (res) {
        this.result.set(res);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : undefined;
      this.error.set(message || 'No se pudo registrar el evento de emergencia.');
    } finally {
      this.submitting.set(false);
    }
  }

  clearResult() {
    this.result.set(null);
    this.selectedType.set(null);
  }

  clearError() {
    this.error.set(null);
  }
}

import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { EmergencyApiService } from '../../core/services/emergency-api.service';
import {
  EmergencyCreateRequest,
  EmergencyReportResult,
  EmergencyProtocol,
  EmergencyType,
} from '../../core/models/emergency.models';

@Component({
  selector: 'app-emergency-report',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="emergency-container">
        <div class="emergency-card" *ngIf="!submitting()">
        <h2>Reportar dolor o emergencia</h2>
        <p class="subtitle">
          Si sientes dolor o experimentas una emergencia durante el entrenamiento,
          repórtalo inmediatamente. El entrenamiento se detendrá y se notificará a tu entrenador.
        </p>

        <div class="type-selector">
          <button
            class="type-btn"
            [class.selected]="selectedType() === 'DOLORE'"
            (click)="selectType('DOLORE')"
          >
            <span class="icon">⚠</span>
            <span>Dolor durante el entrenamiento</span>
          </button>
          <button
            class="type-btn emergency"
            [class.selected]="selectedType() === 'EMERGENCIA'"
            (click)="selectType('EMERGENCIA')"
          >
            <span class="icon">🚨</span>
            <span>Emergencia</span>
          </button>
        </div>

        <div class="session-info" *ngIf="sessionId()">
          <p><strong>Sesión activa:</strong> #{{ sessionId() }}</p>
          <p class="warning">Al reportar, la sesión se pausará y los temporizadores se detendrán.</p>
        </div>

        <div class="protocol-preview" *ngIf="protocol()">
          <h3>Protocolo de seguridad</h3>
          <div class="protocol-content">
            <p><strong>{{ protocol()!.title }}</strong></p>
            <p>{{ protocol()!.message }}</p>
            <ul>
              <li *ngFor="let step of protocol()!.steps">{{ step }}</li>
            </ul>
            <p class="alert" *ngIf="protocol()!.contactEmergencyServices">
              ⚠ Ante señales de alarma, contacta los servicios de emergencia locales de inmediato.
            </p>
            <p class="alert" *ngIf="protocol()!.trainerMayNotRespond">
              ⚠ El entrenador podría no estar disponible. No demores la búsqueda de ayuda urgente.
            </p>
          </div>
        </div>

        <button
          class="btn-report"
          [disabled]="!selectedType() || submitting()"
          (click)="submitReport()"
        >
          {{ submitting() ? 'Procesando...' : 'Reportar ' + (selectedType() === 'EMERGENCIA' ? 'Emergencia' : 'Dolor') }}
        </button>

        <p class="hint" *ngIf="!selectedType()">
          Selecciona el tipo de reporte para continuar.
        </p>
      </div>

      <div class="emergency-card result-card" *ngIf="result()">
        <h2 [class]="result()!.trainerMayNotRespond ? 'result-title alert' : 'result-title'">
          Evento registrado
        </h2>
        <p><strong>ID del evento:</strong> {{ result()!.eventId }}</p>
        <p><strong>Estado:</strong> {{ result()!.status }}</p>
        <p><strong>Entrega:</strong> {{ result()!.deliveryStatus }}</p>
        <p>{{ result()!.message }}</p>

        <div class="protocol-reminder" *ngIf="result()!.protocol">
          <h3>Qué hacer ahora</h3>
          <p>{{ result()!.protocol.message }}</p>
          <ul>
            <li *ngFor="let step of result()!.protocol.steps">{{ step }}</li>
          </ul>
        </div>

        <button class="btn-close" (click)="clearResult()">Cerrar</button>
      </div>

      <div class="error-banner" *ngIf="error()">
        {{ error() }}
        <button class="btn-dismiss" (click)="clearError()">Descartar</button>
      </div>
    </div>
  `,
  styles: [`
    .emergency-container {
      max-width: 600px;
      margin: 24px auto;
      padding: 0 16px;
      font-family: system-ui, -apple-system, sans-serif;
    }
    .emergency-card {
      border: 1px solid #ddd;
      border-radius: 12px;
      padding: 24px;
      background: #fff;
    }
    .result-card {
      border-color: #28a745;
      background: #f8fff9;
    }
    h2 { margin-top: 0; font-size: 1.5rem; }
    .result-title { color: #28a745; }
    .result-title.alert { color: #dc3545; }
    .subtitle { color: #666; margin-bottom: 20px; }
    .type-selector { display: flex; gap: 12px; margin-bottom: 20px; }
    .type-btn {
      flex: 1;
      padding: 16px;
      border: 2px solid #ddd;
      border-radius: 8px;
      background: #fff;
      cursor: pointer;
      font-size: 14px;
      display: flex;
      align-items: center;
      gap: 10px;
      transition: all 0.2s;
    }
    .type-btn.selected {
      border-color: #007bff;
      background: #e7f1ff;
    }
    .type-btn.emergency.selected {
      border-color: #dc3545;
      background: #fdecea;
    }
    .type-btn:disabled { opacity: 0.6; cursor: not-allowed; }
    .icon { font-size: 20px; }
    .session-info { background: #f8f9fa; border-radius: 8px; padding: 12px; margin-bottom: 20px; font-size: 14px; }
    .warning { color: #856404; font-size: 13px; margin-top: 6px; }
    .protocol-preview { margin-top: 20px; padding: 16px; background: #f8f9fa; border-radius: 8px; }
    .protocol-preview h3 { margin-top: 0; font-size: 1.1rem; color: #495057; }
    .protocol-content p { margin: 8px 0; }
    .protocol-content ul { padding-left: 20px; }
    .alert { color: #dc3545; font-weight: 600; margin-top: 10px; }
    .btn-report {
      width: 100%;
      padding: 16px;
      border: none;
      border-radius: 8px;
      background: #dc3545;
      color: #fff;
      font-size: 16px;
      font-weight: 600;
      cursor: pointer;
      margin-top: 20px;
    }
    .btn-report:disabled { background: #999; cursor: not-allowed; }
    .btn-close {
      padding: 10px 20px;
      border: none;
      border-radius: 6px;
      background: #6c757d;
      color: #fff;
      cursor: pointer;
    }
    .btn-dismiss {
      background: transparent;
      border: none;
      color: #dc3545;
      cursor: pointer;
      font-size: 12px;
      margin-left: 8px;
    }
    .error-banner {
      background: #fdecea;
      border: 1px solid #dc3545;
      color: #dc3545;
      padding: 12px;
      border-radius: 6px;
      margin-top: 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .hint { color: #888; font-size: 14px; margin-top: 12px; }
  `],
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
    this.loadProtocol();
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
      const p = await this.emergencyApi.getStaticProtocol().toPromise();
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
      const res = await this.emergencyApi.reportEmergency(payload).toPromise();
      if (res) {
        this.result.set(res);
      }
    } catch (err: any) {
      this.error.set(err?.message || 'No se pudo registrar el evento de emergencia.');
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

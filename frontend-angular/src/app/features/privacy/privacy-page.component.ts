import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthApiService } from '../../core/services/auth-api.service';
import { PrivacyApiService } from '../../core/services/privacy-api.service';
import { Consent, ConsentScope, DeletionRequest, TrainerConsent } from '../../core/models/privacy.models';
import { FriendlyDatePipe } from '../../shared/pipes/friendly-date.pipe';
import { UiLabelPipe } from '../../shared/pipes/ui-label.pipe';
import { formatConsentDescription } from '../../shared/utils/ui-labels.util';

@Component({
  selector: 'app-privacy-page',
  imports: [CommonModule, FormsModule, UiLabelPipe, FriendlyDatePipe],
  templateUrl: './privacy-page.component.html',
})
export class PrivacyPageComponent implements OnInit {
  private readonly privacyApi = inject(PrivacyApiService);
  readonly authApi = inject(AuthApiService);

  readonly consents = signal<Consent[]>([]);
  readonly trainerConsent = signal<TrainerConsent | null>(null);
  readonly deletionRequests = signal<DeletionRequest[]>([]);
  readonly loading = signal(false);
  readonly exportStatus = signal('');
  readonly error = signal('');
  readonly success = signal('');
  readonly pendingRevokeScope = signal<ConsentScope | null>(null);
  readonly confirmDeletionOpen = signal(false);
  deletionReason = '';

  readonly scopes: ConsentScope[] = ['AVISO_PRIVACIDAD', 'DATOS_SENSIBLES', 'IA_EXTERNA'];
  trainerAccepts = false;
  trainerCertificateUrl = '';

  ngOnInit(): void {
    this.loadPrivacy();
  }

  get isTrainer(): boolean {
    return this.authApi.currentUser()?.role === 'ENTRENADOR';
  }

  consentFor(scope: ConsentScope): Consent | undefined {
    return this.consents().find((consent) => consent.scope === scope);
  }

  loadPrivacy(): void {
    this.loading.set(true);
    this.error.set('');
    this.privacyApi.listConsents().subscribe({
      next: (consents) => this.consents.set(consents),
      error: (error: Error) => this.error.set(error.message),
    });
    this.privacyApi.listDeletionRequests().subscribe({
      next: (requests) => this.deletionRequests.set(requests),
      error: (error: Error) => this.error.set(error.message),
      complete: () => this.loading.set(false),
    });
    if (this.isTrainer) {
      this.privacyApi.getTrainerConsent().subscribe({
        next: (consent) => {
          this.trainerConsent.set(consent);
          this.trainerAccepts = consent.acepta_tratamiento_datos;
          this.trainerCertificateUrl = consent.url_certificado ?? '';
        },
        error: (error: Error) => {
          if (!error.message.includes('404') && error.message !== 'Consentimiento de entrenador no encontrado') {
            this.error.set(error.message);
          }
        },
      });
    }
  }

  setConsent(scope: ConsentScope, accepted: boolean): void {
    const today = new Date().toISOString().slice(0, 10);
    const current = this.consentFor(scope);
    const payload = {
      version: current?.version ?? '1.0',
      scope,
      status: accepted ? 'ACEPTADO' as const : 'REVOCADO' as const,
      effectiveDate: today,
      source: 'PRIVACY_PAGE',
    };
    this.privacyApi.upsertConsent(payload).subscribe({
      next: (consent) => {
        this.consents.set([consent, ...this.consents().filter((item) => item.scope !== consent.scope)]);
        this.success.set('Consentimiento actualizado.');
      },
      error: (error: Error) => this.error.set(error.message),
    });
  }

  consentDescription(scope: ConsentScope): string {
    return formatConsentDescription(scope);
  }

  requestRevoke(scope: ConsentScope): void {
    this.pendingRevokeScope.set(scope);
  }

  cancelRevoke(): void {
    this.pendingRevokeScope.set(null);
  }

  revokeConsent(consent: Consent | undefined): void {
    if (!consent) return;
    this.pendingRevokeScope.set(null);
    this.privacyApi.revokeConsent(consent.id).subscribe({
      next: (updated) => {
        this.consents.set([updated, ...this.consents().filter((item) => item.scope !== updated.scope)]);
        this.success.set('Permiso desactivado correctamente.');
      },
      error: (error: Error) => this.error.set(error.message),
    });
  }

  saveTrainerConsent(): void {
    this.privacyApi.saveTrainerConsent({
      acepta_tratamiento_datos: this.trainerAccepts,
      fecha_consentimiento: new Date().toISOString().slice(0, 10),
      url_certificado: this.trainerCertificateUrl || undefined,
    }).subscribe({
      next: (consent) => {
        this.trainerConsent.set(consent);
        this.success.set('Consentimiento de entrenador guardado.');
      },
      error: (error: Error) => this.error.set(error.message),
    });
  }

  exportData(): void {
    this.exportStatus.set('Generando...');
    this.privacyApi.exportUserData().subscribe({
      next: (data) => {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `evolvia-datos-${new Date().toISOString().slice(0, 10)}.json`;
        anchor.click();
        URL.revokeObjectURL(url);
        this.exportStatus.set('Exportación descargada.');
      },
      error: (error: Error) => {
        this.exportStatus.set('');
        this.error.set(error.message);
      },
    });
  }

  openDeletionConfirm(): void {
    this.confirmDeletionOpen.set(true);
  }

  cancelDeletionConfirm(): void {
    this.confirmDeletionOpen.set(false);
  }

  requestDeletion(): void {
    this.confirmDeletionOpen.set(false);
    this.privacyApi.createDeletionRequest({ reason: this.deletionReason || undefined }).subscribe({
      next: (request) => {
        this.deletionRequests.set([request, ...this.deletionRequests()]);
        this.deletionReason = '';
        this.success.set('Solicitud de eliminación registrada.');
      },
      error: (error: Error) => this.error.set(error.message),
    });
  }
}

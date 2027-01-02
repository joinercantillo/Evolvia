import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  AiConfirmationResponse,
  AiConversationResponse,
  AiProposalItem,
} from '../../core/models/ai-assistant.models';
import { AiAssistantApiService } from '../../core/services/ai-assistant-api.service';
import { UiLabelPipe } from '../../shared/pipes/ui-label.pipe';
import { formatProposalField } from '../../shared/utils/ui-labels.util';

interface ChatEntry {
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

@Component({
  selector: 'app-ai-assistant-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, UiLabelPipe],
  template: `
    <section class="mx-auto max-w-6xl space-y-6">
      <header class="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span
            class="inline-flex items-center gap-1.5 rounded-full border border-secondary/35 bg-secondary-container px-3 py-1 text-xs font-semibold text-secondary"
          >
            <span class="material-symbols-outlined text-sm">smart_toy</span>
            Asistente EvolvIA
          </span>
          <h1 class="mt-2 text-2xl font-bold text-on-surface sm:text-3xl">
            Tu Asistente de Entrenamiento
          </h1>
          <p class="mt-1 text-sm text-on-surface-variant">
            Cuéntanos tus medidas, objetivos o molestias con tus propias palabras. Tú siempre revisas, editas y confirmas antes de guardar cambios en tu perfil.
          </p>
        </div>
        <a
          routerLink="/perfil"
          class="rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2 text-xs font-semibold text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
        >
          Ir al formulario manual
        </a>
      </header>

      @if (errorMessage()) {
        <div class="rounded-2xl border border-error/45 bg-error-container p-3.5 text-sm text-on-error-container">
          {{ errorMessage() }}
        </div>
      }

      @if (confirmationResult(); as conf) {
        <div class="rounded-2xl border border-primary/40 bg-primary-container p-4 text-sm text-primary">
          <strong>{{ conf.message || '¡Listo! Guardamos los cambios en tu perfil.' }}</strong>
          <span class="ml-2 text-xs">({{ conf.sent }} dato(s) guardados)</span>
        </div>
      }

      <div class="grid gap-6 lg:grid-cols-12">
        <!-- Panel de conversación -->
        <div class="flex flex-col rounded-2xl border border-outline-variant bg-surface-container-low p-5 lg:col-span-6">
          <div class="flex items-center justify-between border-b border-outline-variant pb-3">
            <h2 class="text-base font-bold text-on-surface">Conversación</h2>
            @if (conversation()) {
              <span class="text-[11px] font-medium text-secondary">Sesión activa</span>
            }
          </div>

          <div class="mt-3 flex flex-wrap gap-1.5">
            @for (quick of quickPrompts; track quick) {
              <button
                type="button"
                (click)="useQuickPrompt(quick)"
                class="rounded-lg border border-outline-variant bg-surface px-2.5 py-1 text-[11px] text-on-surface-variant hover:border-secondary/50 hover:text-on-surface"
              >
                {{ quick }}
              </button>
            }
          </div>

          <div class="mt-4 flex-1 space-y-3 overflow-y-auto rounded-xl border border-outline-variant bg-surface p-4 min-h-64 max-h-96">
            @if (messages().length === 0) {
              <p class="text-xs text-on-surface-variant">
                Escribe un mensaje para iniciar, por ejemplo: <em>"Mido 176 cm, peso 74 kg, quiero perder grasa hasta 70 kg y tengo molestia moderada en la rodilla izquierda"</em>.
              </p>
            } @else {
              @for (msg of messages(); track msg.timestamp + msg.text) {
                <div [class]="msg.sender === 'user' ? 'flex justify-end' : 'flex justify-start'">
                  <div
                    [class]="
                      msg.sender === 'user'
                        ? 'max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-3.5 py-2.5 text-xs font-medium text-on-primary'
                        : 'max-w-[85%] rounded-2xl rounded-bl-sm border border-outline-variant bg-surface-container px-3.5 py-2.5 text-xs text-on-surface'
                    "
                  >
                    {{ msg.text }}
                  </div>
                </div>
              }
            }
          </div>

          <div class="mt-4 flex gap-2">
            <input
              type="text"
              [(ngModel)]="messageDraft"
              (keyup.enter)="send()"
              placeholder="Escribe tus datos o limitaciones..."
              class="flex-1 rounded-xl border border-outline-variant bg-surface px-3.5 py-2.5 text-sm text-on-surface focus:border-primary focus:outline-none"
            />
            <button
              type="button"
              [disabled]="sending() || !messageDraft.trim()"
              (click)="send()"
              class="rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-on-primary transition hover:brightness-110 disabled:opacity-50"
            >
              {{ sending() ? 'Analizando...' : 'Enviar' }}
            </button>
          </div>
        </div>

        <!-- Panel de sugerencias detectadas -->
        <div class="rounded-2xl border border-outline-variant bg-surface-container-low p-5 lg:col-span-6">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant pb-3">
            <div>
              <h2 class="text-base font-bold text-on-surface">
                Datos detectados para tu perfil ({{ proposals().length }})
              </h2>
              <p class="text-xs text-on-surface-variant">
                Confirmados listos para guardar: <strong class="font-mono text-primary">{{ confirmedCount() }}</strong>
              </p>
            </div>
            <button
              type="button"
              [disabled]="sendingToCore() || confirmedCount() === 0"
              (click)="sendConfirmedToCore()"
              class="rounded-xl bg-secondary px-3.5 py-2 text-xs font-bold text-on-primary transition hover:brightness-110 disabled:opacity-40"
            >
              {{ sendingToCore() ? 'Guardando...' : 'Guardar en mi perfil' }}
            </button>
          </div>

          @if (conversation()?.manualFormRecommended) {
            <div class="mt-3 rounded-xl border border-tertiary/40 bg-tertiary-container p-3 text-xs text-tertiary">
              El asistente recomienda completar los datos faltantes desde el formulario manual de perfil.
            </div>
          }

          @if (proposals().length === 0) {
            <p class="mt-4 rounded-xl border border-outline-variant bg-surface p-4 text-xs text-on-surface-variant">
              Aquí aparecerán los datos que detectemos en tu mensaje (medidas, objetivos o molestias) para que los apruebes antes de guardar.
            </p>
          } @else {
            <div class="mt-4 space-y-3">
              @for (item of proposals(); track item.proposalId) {
                <article class="rounded-xl border border-outline-variant bg-surface p-3.5">
                  <div class="flex items-start justify-between gap-2">
                    <div>
                      <span class="text-xs font-bold text-secondary">
                        {{ fieldLabel(item.entity, item.attribute) }}
                      </span>
                      <p class="mt-1 text-sm font-bold text-on-surface">{{ item.value }}</p>
                      @if (item.evidence) {
                        <p class="mt-0.5 text-[11px] text-on-surface-variant">
                          Según lo que nos dijiste: "{{ item.evidence }}"
                        </p>
                      }
                      @if (item.clarificationQuestion) {
                        <p class="mt-1 text-[11px] text-tertiary">
                          Aclaración: {{ item.clarificationQuestion }}
                        </p>
                      }
                    </div>
                    <span
                      [class]="
                        item.status === 'CONFIRMED'
                          ? 'rounded-full border border-primary/40 bg-primary-container px-2.5 py-0.5 text-[10px] font-bold text-primary'
                          : item.status === 'REJECTED'
                            ? 'rounded-full border border-error/40 bg-error-container px-2.5 py-0.5 text-[10px] font-bold text-error'
                            : 'rounded-full border border-tertiary/40 bg-tertiary-container px-2.5 py-0.5 text-[10px] font-bold text-tertiary'
                      "
                    >
                      {{ item.status | uiLabel:'proposalStatus' }}
                    </span>
                  </div>

                  @if (editingProposalId() === item.proposalId) {
                    <div class="mt-3 flex gap-2">
                      <input
                        type="text"
                        [(ngModel)]="editValueDraft"
                        class="flex-1 rounded-lg border border-outline-variant bg-surface-container px-2.5 py-1.5 text-xs text-on-surface"
                      />
                      <button
                        type="button"
                        (click)="saveEdit(item)"
                        class="rounded-lg bg-primary px-3 py-1 text-xs font-bold text-on-primary"
                      >
                        Guardar
                      </button>
                      <button
                        type="button"
                        (click)="cancelEdit()"
                        class="rounded-lg border border-outline-variant px-2.5 py-1 text-xs text-on-surface-variant"
                      >
                        Cancelar
                      </button>
                    </div>
                  } @else {
                    <div class="mt-3 flex flex-wrap gap-2">
                      @if (item.status === 'PENDING') {
                        <button
                          type="button"
                          (click)="confirmProposal(item)"
                          class="rounded-lg border border-primary/45 bg-primary-container px-2.5 py-1 text-xs font-semibold text-primary hover:brightness-110"
                        >
                          Confirmar
                        </button>
                      }
                      @if (item.status !== 'REJECTED') {
                        <button
                          type="button"
                          (click)="startEdit(item)"
                          class="rounded-lg border border-outline-variant px-2.5 py-1 text-xs text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          (click)="discardProposal(item)"
                          class="rounded-lg border border-error/40 px-2.5 py-1 text-xs text-error hover:bg-error-container"
                        >
                          Descartar
                        </button>
                      }
                    </div>
                  }
                </article>
              }
            </div>
          }
        </div>
      </div>
    </section>
  `,
})
export class AiAssistantPageComponent {
  private readonly aiApi = inject(AiAssistantApiService);

  readonly quickPrompts = [
    'Mido 175 cm, peso 76 kg y mi actividad es moderada',
    'Mi objetivo es perder grasa y llegar a 72 kg',
    'Tengo molestia moderada en la rodilla izquierda al saltar',
  ] as const;

  messageDraft = '';
  editValueDraft = '';

  readonly conversation = signal<AiConversationResponse | null>(null);
  readonly messages = signal<ChatEntry[]>([]);
  readonly sending = signal(false);
  readonly sendingToCore = signal(false);
  readonly editingProposalId = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly confirmationResult = signal<AiConfirmationResponse | null>(null);

  readonly proposals = computed<AiProposalItem[]>(() => this.conversation()?.proposals ?? []);
  readonly confirmedCount = computed(
    () => this.proposals().filter((p) => p.status === 'CONFIRMED').length,
  );

  fieldLabel(entity: string, attribute: string): string {
    return formatProposalField(entity, attribute);
  }

  useQuickPrompt(text: string): void {
    this.messageDraft = text;
  }

  send(): void {
    const text = this.messageDraft.trim();
    if (!text || this.sending()) return;

    this.errorMessage.set(null);
    this.confirmationResult.set(null);
    this.sending.set(true);
    this.messages.update((list) => [
      ...list,
      { sender: 'user', text, timestamp: new Date().toISOString() },
    ]);
    this.messageDraft = '';

    const current = this.conversation();
    const req$ = current
      ? this.aiApi.sendMessage(current.conversationId, text)
      : this.aiApi.createConversation(text);

    req$.subscribe({
      next: (conv) => {
        this.conversation.set(conv);
        this.sending.set(false);
        this.messages.update((list) => [
          ...list,
          {
            sender: 'assistant',
            text: `Encontré ${conv.proposals.length} dato(s) nuevo(s) para actualizar tu perfil. Revísalos, edítalos o confírmalos antes de guardar.`,
            timestamp: new Date().toISOString(),
          },
        ]);
      },
      error: (err: Error) => {
        this.sending.set(false);
        this.errorMessage.set(err.message);
      },
    });
  }

  confirmProposal(item: AiProposalItem): void {
    const conv = this.conversation();
    if (!conv) return;
    this.errorMessage.set(null);
    this.aiApi.confirmProposal(conv.conversationId, item.proposalId).subscribe({
      next: (updated) => this.replaceProposal(updated),
      error: (err: Error) => this.errorMessage.set(err.message),
    });
  }

  discardProposal(item: AiProposalItem): void {
    const conv = this.conversation();
    if (!conv) return;
    this.errorMessage.set(null);
    this.aiApi.discardProposal(conv.conversationId, item.proposalId).subscribe({
      next: (updated) => this.replaceProposal(updated),
      error: (err: Error) => this.errorMessage.set(err.message),
    });
  }

  startEdit(item: AiProposalItem): void {
    this.editingProposalId.set(item.proposalId);
    this.editValueDraft = String(item.value ?? '');
  }

  cancelEdit(): void {
    this.editingProposalId.set(null);
    this.editValueDraft = '';
  }

  saveEdit(item: AiProposalItem): void {
    const conv = this.conversation();
    if (!conv) return;
    const parsedValue =
      item.dataType === 'number' ? Number(this.editValueDraft) : this.editValueDraft.trim();
    this.aiApi.editProposal(conv.conversationId, item.proposalId, parsedValue).subscribe({
      next: (updated) => {
        this.replaceProposal(updated);
        this.cancelEdit();
      },
      error: (err: Error) => this.errorMessage.set(err.message),
    });
  }

  sendConfirmedToCore(): void {
    const conv = this.conversation();
    if (!conv) return;
    this.errorMessage.set(null);
    this.sendingToCore.set(true);
    this.aiApi.confirmAll(conv.conversationId).subscribe({
      next: (res) => {
        this.sendingToCore.set(false);
        this.confirmationResult.set(res);
      },
      error: (err: Error) => {
        this.sendingToCore.set(false);
        this.errorMessage.set(err.message);
      },
    });
  }

  private replaceProposal(updated: AiProposalItem): void {
    this.conversation.update((conv) => {
      if (!conv) return conv;
      return {
        ...conv,
        proposals: conv.proposals.map((p) => (p.proposalId === updated.proposalId ? updated : p)),
      };
    });
  }
}

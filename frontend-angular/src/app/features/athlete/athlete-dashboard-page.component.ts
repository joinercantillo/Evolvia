import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AiConversationResponse } from '../../core/models/ai-assistant.models';
import { AthleteDashboardSummary } from '../../core/models/dashboard.models';
import { LimitationItem, SafeExercisesResponse } from '../../core/models/limitations.models';
import { ProgramDetail, ProgramSummaryItem } from '../../core/models/program.models';
import { RecommendationSummary } from '../../core/models/recommendations.models';
import { AiAssistantApiService } from '../../core/services/ai-assistant-api.service';
import { DashboardApiService } from '../../core/services/dashboard-api.service';
import { LimitationsApiService } from '../../core/services/limitations-api.service';
import { ProgramsApiService } from '../../core/services/programs-api.service';
import { RecommendationsApiService } from '../../core/services/recommendations-api.service';
import { FriendlyDatePipe } from '../../shared/pipes/friendly-date.pipe';
import { UiLabelPipe } from '../../shared/pipes/ui-label.pipe';
import { formatProposalField } from '../../shared/utils/ui-labels.util';

export type AthletePanelTab = 'resumen' | 'plan' | 'seguridad' | 'copiloto';

@Component({
  selector: 'app-athlete-dashboard-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, UiLabelPipe, FriendlyDatePipe],
  template: `
    <section class="mx-auto max-w-6xl space-y-5">
      <header class="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span
            class="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary-container px-3 py-1 text-xs font-semibold text-primary"
          >
            <span class="material-symbols-outlined text-sm" aria-hidden="true">sprint</span>
            Tu espacio
          </span>
          <h1 class="mt-2 font-headline text-2xl font-bold text-on-surface sm:text-3xl">
            {{ summary()?.displayName || 'Panel de Entrenamiento' }}
          </h1>
          <p class="mt-1 text-xs text-on-surface-variant sm:text-sm">
            Consulta tu resumen, plan semanal, seguridad física y asistente IA desde un mismo lugar.
          </p>
        </div>

        @if (activeProgram(); as prog) {
          <span
            class="inline-flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary-container px-3 py-1.5 text-xs font-semibold text-primary tabular-nums"
          >
            <span class="material-symbols-outlined text-[15px]" aria-hidden="true">calendar_today</span>
            {{ prog.weeksCount }} {{ prog.weeksCount === 1 ? 'semana' : 'semanas' }} · {{ prog.validationStatus | uiLabel:'status' }}
          </span>
        }
      </header>

      <!-- Sub-navegación interna estilo Stitch (cambiar paneles sin salir del dashboard) -->
      <nav
        aria-label="Subsecciones del panel atleta"
        class="flex flex-wrap items-center gap-1.5 rounded-xl border border-outline-variant bg-surface-container-low p-1.5"
      >
        @for (tab of tabs; track tab.id) {
          <button
            type="button"
            (click)="selectTab(tab.id)"
            [attr.aria-pressed]="activeTab() === tab.id"
            [class]="
              activeTab() === tab.id
                ? 'inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-bold text-on-primary transition'
                : 'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-on-surface-variant transition hover:bg-surface-container hover:text-on-surface'
            "
          >
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">{{ tab.icon }}</span>
            <span>{{ tab.label }}</span>
          </button>
        }
      </nav>

      @if (error()) {
        <div class="rounded-2xl border border-error/40 bg-error-container p-4 text-sm text-on-error-container">
          {{ error() }}
        </div>
      }

      <!-- Banner clínico dinámico (solo aparece si el backend reporta validación pendiente o limitaciones activas) -->
      @if (summary(); as data) {
        @if (data.pendingRecommendationsCount > 0 || data.activeLimitationsCount > 0) {
          <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-tertiary/40 bg-tertiary-container/40 px-4 py-2.5">
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-[18px] text-tertiary" aria-hidden="true">hourglass_top</span>
              <p class="text-xs text-on-surface-variant sm:text-sm">
                <strong class="text-tertiary">Estado clínico activo:</strong>
                {{ data.activeLimitationsCount }} limitación(es) registrada(s) ·
                {{ data.pendingRecommendationsCount }} recomendación(es) en revisión.
              </p>
            </div>
            <button
              type="button"
              (click)="selectTab('seguridad')"
              class="rounded-md bg-tertiary-container px-2.5 py-1 text-xs font-semibold text-tertiary hover:brightness-110"
            >
              Ver detalles
            </button>
          </div>
        }
      }

      <!-- SUBPANEL 1: RESUMEN -->
      @if (activeTab() === 'resumen') {
        @if (loading()) {
          <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            @for (item of [1, 2, 3, 4]; track item) {
              <div class="h-28 animate-pulse rounded-2xl border border-outline-variant bg-surface-container-low"></div>
            }
          </div>
        } @else if (summary(); as data) {
          @if (data.partialFailures.length > 0) {
            <div class="rounded-xl border border-tertiary/40 bg-tertiary-container/40 p-3 text-xs text-tertiary">
              Algunos datos no pudieron cargarse en este momento. Intenta actualizar en unos segundos.
            </div>
          }

          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <article class="flex items-center gap-3.5 rounded-xl border border-outline-variant bg-surface-container-low p-4">
              <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-container text-primary">
                <span class="material-symbols-outlined text-xl" aria-hidden="true">monitor_heart</span>
              </span>
              <div class="min-w-0">
                <p class="font-mono text-xl font-bold text-on-surface tabular-nums">{{ data.bmi ?? '—' }}</p>
                <p class="text-xs text-on-surface-variant">
                  IMC · {{ data.onboardingCompleted ? 'Perfil completo' : 'Completa tu perfil' }}
                </p>
              </div>
            </article>

            <article class="flex items-center gap-3.5 rounded-xl border border-outline-variant bg-surface-container-low p-4">
              <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-tertiary-container text-tertiary">
                <span class="material-symbols-outlined text-xl" aria-hidden="true">healing</span>
              </span>
              <div class="min-w-0">
                <p class="font-mono text-xl font-bold text-on-surface tabular-nums">{{ data.activeLimitationsCount }}</p>
                <p class="text-xs text-on-surface-variant">Limitaciones activas</p>
              </div>
            </article>

            <article class="flex items-center gap-3.5 rounded-xl border border-outline-variant bg-surface-container-low p-4">
              <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary-container text-secondary">
                <span class="material-symbols-outlined text-xl" aria-hidden="true">calendar_month</span>
              </span>
              <div class="min-w-0">
                <p class="font-mono text-xl font-bold text-on-surface tabular-nums">
                  {{ data.activeProgramsCount }} / {{ data.programsCount }}
                </p>
                <p class="text-xs text-on-surface-variant">Programas activos</p>
              </div>
            </article>

            <article class="flex items-center gap-3.5 rounded-xl border border-outline-variant bg-surface-container-low p-4">
              <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-container text-primary">
                <span class="material-symbols-outlined text-xl" aria-hidden="true">auto_awesome</span>
              </span>
              <div class="min-w-0">
                <p class="font-mono text-xl font-bold text-on-surface tabular-nums">{{ data.pendingRecommendationsCount }}</p>
                <p class="text-xs text-on-surface-variant">Recomendaciones pendientes</p>
              </div>
            </article>
          </div>

          <div class="grid gap-4 lg:grid-cols-12">
            <section class="rounded-2xl border border-outline-variant bg-surface-container-low p-5 lg:col-span-7 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <h2 class="text-sm font-bold text-on-surface">Estado corporal y objetivos</h2>
                <a routerLink="/mediciones" class="text-xs font-semibold text-primary hover:underline">Ir a evolución →</a>
              </div>
              <div class="grid gap-3 sm:grid-cols-2">
                <div class="rounded-xl border border-outline-variant bg-surface p-3.5">
                  <p class="text-xs text-on-surface-variant">Último peso registrado</p>
                  <p class="mt-1 font-mono text-lg font-bold text-on-surface tabular-nums">
                    {{ data.latestWeightKg !== null ? data.latestWeightKg + ' kg' : 'Sin medición' }}
                  </p>
                  <p class="mt-0.5 text-[11px] text-on-surface-variant">
                    {{ data.latestMeasurementDate || 'Registra tu primera medición en Evolución' }}
                  </p>
                </div>
                <div class="rounded-xl border border-outline-variant bg-surface p-3.5">
                  <p class="text-xs text-on-surface-variant">Objetivos activos</p>
                  <p class="mt-1 font-mono text-lg font-bold text-secondary tabular-nums">{{ data.activeObjectivesCount }}</p>
                  <a routerLink="/objetivos" class="mt-0.5 inline-block text-[11px] font-semibold text-primary hover:underline">
                    Gestionar objetivos →
                  </a>
                </div>
              </div>
            </section>

            <section class="rounded-2xl border border-outline-variant bg-surface-container-low p-5 lg:col-span-5 space-y-3">
              <h2 class="text-sm font-bold text-on-surface">Accesos rápidos</h2>
              <div class="grid grid-cols-2 gap-2.5 text-xs">
                <a routerLink="/perfil" class="rounded-xl border border-outline-variant bg-surface p-3 font-semibold text-on-surface hover:border-primary/40">
                  Perfil físico
                </a>
                <a routerLink="/ejercicios" class="rounded-xl border border-outline-variant bg-surface p-3 font-semibold text-on-surface hover:border-primary/40">
                  Catálogo
                </a>
                <a routerLink="/programas" class="rounded-xl border border-outline-variant bg-surface p-3 font-semibold text-on-surface hover:border-primary/40">
                  Programas
                </a>
                <a routerLink="/recomendaciones" class="rounded-xl border border-outline-variant bg-surface p-3 font-semibold text-on-surface hover:border-primary/40">
                  Recomendaciones IA
                </a>
              </div>
            </section>
          </div>
        }
      }

      <!-- SUBPANEL 2: MI PLAN Y RUTINA IA (datos reales de ProgramsApiService + RecommendationsApiService) -->
      @if (activeTab() === 'plan') {
        <div class="grid gap-5 lg:grid-cols-12">
          <section class="rounded-2xl border border-outline-variant bg-surface-container-low p-5 lg:col-span-8 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 class="text-base font-bold text-on-surface">
                  {{ programDetail()?.name || 'Mi Plan de Entrenamiento' }}
                </h2>
                <p class="text-xs text-on-surface-variant">
                  Aquí ves tu plan de entrenamiento actual organizado por semanas.
                </p>
              </div>
              <div class="flex items-center gap-2">
                <div class="inline-flex rounded-lg border border-outline-variant bg-surface p-0.5 text-xs">
                  <button
                    type="button"
                    (click)="planViewMode.set('semanal')"
                    [class]="planViewMode() === 'semanal' ? 'rounded-md bg-primary px-2.5 py-1 font-bold text-on-primary' : 'px-2.5 py-1 text-on-surface-variant'"
                  >
                    Semanal
                  </button>
                  <button
                    type="button"
                    (click)="planViewMode.set('diaria')"
                    [class]="planViewMode() === 'diaria' ? 'rounded-md bg-primary px-2.5 py-1 font-bold text-on-primary' : 'px-2.5 py-1 text-on-surface-variant'"
                  >
                    Diaria
                  </button>
                </div>
                <a routerLink="/programas" class="text-xs font-semibold text-primary hover:underline">Abrir módulo →</a>
              </div>
            </div>

            @if (planLoading()) {
              <p class="text-xs text-on-surface-variant">Cargando programas registrados...</p>
            } @else if (programDetail(); as detail) {
              @if (detail.weeks.length === 0) {
                <p class="rounded-xl border border-outline-variant bg-surface p-4 text-xs text-on-surface-variant">
                  Este programa aún no tiene semanas ni sesiones cargadas.
                </p>
              } @else {
                @for (week of visibleWeeks(); track week.id) {
                  <div class="space-y-2.5 rounded-xl border border-outline-variant bg-surface p-4">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <p class="text-sm font-bold text-on-surface">
                        Semana {{ week.weekNumber }} · {{ week.focus || 'Planificación general' }}
                      </p>
                      <span class="font-mono text-[11px] text-secondary">{{ week.sessions.length }} sesión(es)</span>
                    </div>

                    @for (session of week.sessions; track session.id) {
                      <div class="space-y-2 rounded-lg border border-outline-variant bg-surface-container-low p-3">
                        <div class="flex items-center justify-between gap-2 text-xs">
                          <span class="font-semibold text-on-surface">{{ session.status | uiLabel:'status' }}</span>
                          <span class="font-mono text-on-surface-variant tabular-nums">
                            {{ session.durationMin ? session.durationMin + ' min' : 'Duración por definir' }}
                          </span>
                        </div>
                        @if (session.exercises.length === 0) {
                          <p class="text-xs text-on-surface-variant">Sin ejercicios asignados a esta sesión.</p>
                        } @else {
                          <div class="space-y-1.5">
                            @for (ex of session.exercises; track ex.detailId) {
                              <div class="flex flex-wrap items-center justify-between gap-2 rounded-md border border-outline-variant bg-surface px-3 py-2 text-xs">
                                <div>
                                  <p class="font-semibold text-on-surface">{{ ex.exerciseName }}</p>
                                  <p class="font-mono text-[11px] text-on-surface-variant tabular-nums">
                                    {{ ex.sets }} × {{ ex.reps }}
                                    @if (ex.loadKg !== null) { · {{ ex.loadKg }} kg }
                                    @if (ex.restSeconds !== null) { · {{ ex.restSeconds }} s }
                                  </p>
                                </div>
                                @if (ex.muscleGroup) {
                                  <span class="rounded bg-secondary-container px-2 py-0.5 text-[10px] font-semibold text-secondary">
                                    {{ ex.muscleGroup | uiLabel:'muscleGroup' }}
                                  </span>
                                }
                              </div>
                            }
                          </div>
                        }
                      </div>
                    }
                  </div>
                }
              }
            } @else {
              <div class="rounded-xl border border-dashed border-outline-variant bg-surface p-6 text-center space-y-2">
                <p class="text-sm font-semibold text-on-surface">Sin programa de entrenamiento registrado</p>
                <p class="text-xs text-on-surface-variant">
                  Cuando generes un plan con IA o crees uno manual, sus semanas y ejercicios aparecerán aquí automáticamente.
                </p>
                <div class="pt-2 flex flex-wrap justify-center gap-2">
                  <a routerLink="/recomendaciones" class="rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-on-primary">
                    Solicitar recomendación IA
                  </a>
                  <a routerLink="/programas" class="rounded-lg border border-outline-variant px-3.5 py-2 text-xs font-semibold text-on-surface">
                    Crear plan manual
                  </a>
                </div>
              </div>
            }
          </section>

          <section class="rounded-2xl border border-outline-variant bg-surface-container-low p-5 lg:col-span-4 space-y-3">
            <div class="flex items-center justify-between">
              <h2 class="text-sm font-bold text-primary">Recomendaciones IA recientes</h2>
              <a routerLink="/recomendaciones" class="text-xs font-semibold text-on-surface-variant hover:text-primary">Ver todas</a>
            </div>
            @if (recommendations().length === 0) {
              <p class="rounded-xl border border-dashed border-outline-variant bg-surface p-4 text-xs text-on-surface-variant">
                Aún no hay recomendaciones generadas por la IA para tu perfil.
              </p>
            } @else {
              <div class="space-y-2.5">
                @for (rec of recommendations(); track rec.id) {
                  <article class="rounded-xl border border-outline-variant bg-surface p-3 text-xs space-y-1">
                    <div class="flex items-center justify-between gap-2">
                      <p class="font-semibold text-on-surface">{{ rec.programName || 'Plan sugerido' }}</p>
                      <span class="rounded bg-tertiary-container px-2 py-0.5 text-[10px] font-bold text-tertiary">
                        {{ rec.validationStatus | uiLabel:'status' }}
                      </span>
                    </div>
                    <p class="text-[11px] text-on-surface-variant">
                      {{ rec.weeksCount }} {{ rec.weeksCount === 1 ? 'semana' : 'semanas' }} · {{ rec.generatedAt | friendlyDate }}
                    </p>
                  </article>
                }
              </div>
            }
          </section>
        </div>
      }

      <!-- SUBPANEL 3: LIMITACIONES Y ALLOWLIST -->
      @if (activeTab() === 'seguridad') {
        <div class="grid gap-5 lg:grid-cols-12">
          <section class="rounded-2xl border border-outline-variant bg-surface-container-low p-5 lg:col-span-5 space-y-3">
            <div class="flex items-center justify-between">
              <h2 class="text-sm font-bold text-on-surface">Limitaciones registradas ({{ limitations().length }})</h2>
              <a routerLink="/limitaciones" class="text-xs font-semibold text-primary hover:underline">Gestionar →</a>
            </div>
            @if (limitations().length === 0) {
              <p class="rounded-xl border border-dashed border-outline-variant bg-surface p-4 text-xs text-on-surface-variant">
                No tienes limitaciones físicas registradas.
              </p>
            } @else {
              <div class="space-y-2">
                @for (lim of limitations(); track lim.id) {
                  <div class="rounded-xl border border-outline-variant bg-surface p-3 text-xs">
                    <div class="flex items-center justify-between gap-2">
                      <span class="font-bold text-on-surface">{{ lim.bodyZone }}</span>
                      <span class="rounded bg-tertiary-container px-2 py-0.5 text-[10px] font-bold text-tertiary">{{ lim.severity | uiLabel:'severity' }}</span>
                    </div>
                    @if (lim.description) {
                      <p class="mt-1 text-on-surface-variant">{{ lim.description }}</p>
                    }
                  </div>
                }
              </div>
            }
          </section>

          <section class="rounded-2xl border border-outline-variant bg-surface-container-low p-5 lg:col-span-7 space-y-3">
            <div class="flex items-center justify-between">
              <h2 class="text-sm font-bold text-on-surface">Ejercicios seguros para ti</h2>
              <a routerLink="/ejercicios" class="text-xs font-semibold text-primary hover:underline">Ver catálogo →</a>
            </div>
            @if (safeExercises(); as safe) {
              <div class="grid gap-3 sm:grid-cols-2">
                <div class="rounded-xl border border-secondary/30 bg-surface p-3.5">
                  <p class="text-xs font-bold text-secondary">Permitidos ({{ safe.allowedExercises.length }})</p>
                  <ul class="mt-2 space-y-1.5 text-xs text-on-surface">
                    @for (ex of safe.allowedExercises.slice(0, 6); track ex.exerciseId) {
                      <li class="truncate">• {{ ex.name }}</li>
                    }
                  </ul>
                </div>
                <div class="rounded-xl border border-error/30 bg-surface p-3.5">
                  <p class="text-xs font-bold text-error">Evitados por seguridad ({{ safe.blockedExercises.length }})</p>
                  @if (safe.blockedExercises.length === 0) {
                    <p class="mt-2 text-xs text-on-surface-variant">Sin restricciones activas.</p>
                  } @else {
                    <ul class="mt-2 space-y-1.5 text-xs text-on-error-container">
                      @for (ex of safe.blockedExercises.slice(0, 6); track ex.exerciseId) {
                        <li class="truncate">• {{ ex.name }}</li>
                      }
                    </ul>
                  }
                </div>
              </div>
            } @else {
              <p class="rounded-xl border border-dashed border-outline-variant bg-surface p-4 text-xs text-on-surface-variant">
                Aquí verás qué ejercicios son seguros para ti según tus lesiones o limitaciones registradas.
              </p>
            }
          </section>
        </div>
      }

      <!-- SUBPANEL 4: ASISTENTE IA EMBEBIDO -->
      @if (activeTab() === 'copiloto') {
        <section class="rounded-2xl border border-outline-variant bg-surface-container-low p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-base font-bold text-primary">Asistente EvolvIA · Consulta rápida</h2>
              <p class="text-xs text-on-surface-variant">
                Escríbele al asistente tus cambios o dudas; las sugerencias para actualizar tu perfil aparecerán aquí para que las revises.
              </p>
            </div>
            <a routerLink="/asistente-ia" class="text-xs font-semibold text-primary hover:underline">
              Abrir asistente completo →
            </a>
          </div>

          <div class="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              [(ngModel)]="copilotPrompt"
              (keyup.enter)="sendCopilotMessage()"
              placeholder="Ej. Peso 74 kg, quiero perder grasa o me molesta la rodilla..."
              class="flex-1 rounded-xl border border-outline-variant bg-surface px-3.5 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
            />
            <button
              type="button"
              [disabled]="copilotSending() || !copilotPrompt.trim()"
              (click)="sendCopilotMessage()"
              class="rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-on-primary transition hover:brightness-110 disabled:opacity-50"
            >
              {{ copilotSending() ? 'Enviando...' : 'Consultar asistente' }}
            </button>
          </div>

          @if (copilotError()) {
            <p class="rounded-xl border border-error/40 bg-error-container p-3 text-xs text-on-error-container">
              {{ copilotError() }}
            </p>
          }

          @if (copilotConversation(); as conv) {
            <div class="space-y-2 rounded-xl border border-outline-variant bg-surface p-4">
              <p class="text-xs font-medium text-secondary">
                Conversación actual · {{ conv.proposals.length }} dato(s) detectado(s)
              </p>
              @if (conv.proposals.length === 0) {
                <p class="text-xs text-on-surface-variant">No detectamos cambios nuevos para tu perfil en este mensaje.</p>
              } @else {
                <div class="grid gap-2 sm:grid-cols-2">
                  @for (p of conv.proposals; track p.proposalId) {
                    <div class="rounded-lg border border-outline-variant bg-surface-container-low p-2.5 text-xs">
                      <span class="text-[11px] font-semibold text-secondary">{{ fieldLabel(p.entity, p.attribute) }}</span>
                      <p class="mt-0.5 font-semibold text-on-surface">{{ p.value }}</p>
                      <span class="text-[10px] text-on-surface-variant">Estado: {{ p.status | uiLabel:'proposalStatus' }}</span>
                    </div>
                  }
                </div>
              }
            </div>
          } @else {
            <p class="rounded-xl border border-dashed border-outline-variant bg-surface p-4 text-xs text-on-surface-variant">
              Aún no has iniciado una consulta con el asistente en esta sesión.
            </p>
          }
        </section>
      }
    </section>
  `,
})
export class AthleteDashboardPageComponent implements OnInit {
  private readonly dashboardApi = inject(DashboardApiService);
  private readonly programsApi = inject(ProgramsApiService);
  private readonly recommendationsApi = inject(RecommendationsApiService);
  private readonly limitationsApi = inject(LimitationsApiService);
  private readonly aiApi = inject(AiAssistantApiService);

  readonly tabs: ReadonlyArray<{ id: AthletePanelTab; label: string; icon: string }> = [
    { id: 'resumen', label: 'Resumen', icon: 'space_dashboard' },
    { id: 'plan', label: 'Mi Plan y Rutina', icon: 'event_note' },
    { id: 'seguridad', label: 'Lesiones y cuidados', icon: 'healing' },
    { id: 'copiloto', label: 'Asistente IA', icon: 'smart_toy' },
  ];

  fieldLabel(entity: string, attribute: string): string {
    return formatProposalField(entity, attribute);
  }

  readonly activeTab = signal<AthletePanelTab>('resumen');
  readonly planViewMode = signal<'semanal' | 'diaria'>('semanal');
  readonly loading = signal(true);
  readonly planLoading = signal(false);
  readonly error = signal<string | null>(null);

  readonly summary = signal<AthleteDashboardSummary | null>(null);
  readonly programs = signal<ProgramSummaryItem[]>([]);
  readonly programDetail = signal<ProgramDetail | null>(null);
  readonly recommendations = signal<RecommendationSummary[]>([]);
  readonly limitations = signal<LimitationItem[]>([]);
  readonly safeExercises = signal<SafeExercisesResponse | null>(null);

  copilotPrompt = '';
  readonly copilotSending = signal(false);
  readonly copilotError = signal<string | null>(null);
  readonly copilotConversation = signal<AiConversationResponse | null>(null);

  readonly activeProgram = computed(
    () => this.programs().find((p) => p.validationStatus === 'ACTIVO') ?? this.programs()[0] ?? null,
  );

  readonly visibleWeeks = computed(() => {
    const detail = this.programDetail();
    if (!detail) return [];
    return this.planViewMode() === 'diaria' ? detail.weeks.slice(0, 1) : detail.weeks;
  });

  private planLoaded = false;
  private securityLoaded = false;

  ngOnInit(): void {
    this.dashboardApi.getAthleteDashboard().subscribe({
      next: (data) => {
        this.summary.set(data);
        this.loading.set(false);
      },
      error: (err: Error) => {
        this.error.set(err.message);
        this.loading.set(false);
      },
    });
  }

  selectTab(tab: AthletePanelTab): void {
    this.activeTab.set(tab);
    if (tab === 'plan' && !this.planLoaded) {
      this.loadPlanPanel();
    }
    if (tab === 'seguridad' && !this.securityLoaded) {
      this.loadSecurityPanel();
    }
  }

  private loadPlanPanel(): void {
    this.planLoaded = true;
    this.planLoading.set(true);
    this.programsApi.listPrograms().subscribe({
      next: (res) => {
        this.programs.set(res.items ?? []);
        const target = this.activeProgram();
        if (target) {
          this.programsApi.getProgram(target.id).subscribe({
            next: (detail) => {
              this.programDetail.set(detail);
              this.planLoading.set(false);
            },
            error: () => this.planLoading.set(false),
          });
        } else {
          this.planLoading.set(false);
        }
      },
      error: () => this.planLoading.set(false),
    });

    this.recommendationsApi.list().subscribe({
      next: (res) => this.recommendations.set(res.items ?? []),
      error: () => {
        // Mantiene estado vacío si no hay recomendaciones disponibles
      },
    });
  }

  private loadSecurityPanel(): void {
    this.securityLoaded = true;
    this.limitationsApi.listLimitations('ACTIVA').subscribe({
      next: (res) => this.limitations.set(res.items ?? []),
      error: () => {
        // Mantiene estado vacío
      },
    });
    this.limitationsApi.getSafeExercises().subscribe({
      next: (res) => this.safeExercises.set(res),
      error: () => {
        // Mantiene estado vacío
      },
    });
  }

  sendCopilotMessage(): void {
    const text = this.copilotPrompt.trim();
    if (!text || this.copilotSending()) return;
    this.copilotError.set(null);
    this.copilotSending.set(true);
    const current = this.copilotConversation();
    const req$ = current
      ? this.aiApi.sendMessage(current.conversationId, text)
      : this.aiApi.createConversation(text);

    req$.subscribe({
      next: (conv) => {
        this.copilotConversation.set(conv);
        this.copilotPrompt = '';
        this.copilotSending.set(false);
      },
      error: (err: Error) => {
        this.copilotError.set(err.message);
        this.copilotSending.set(false);
      },
    });
  }
}

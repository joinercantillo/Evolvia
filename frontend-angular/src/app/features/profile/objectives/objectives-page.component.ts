import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  OBJECTIVE_STATUS_OPTIONS,
  OBJECTIVE_TYPE_PRESETS,
  ObjectivePayload,
  ObjectiveStatus,
  ObjectiveView,
} from '../../../core/models/profile.models';
import { ProfileApiService } from '../../../core/services/profile-api.service';
import {
  PROFILE_LIMITS,
  notPastDateValidator,
  optionalPositiveNumberValidator,
} from '../../../core/validators/profile.validators';
import { UiLabelPipe } from '../../../shared/pipes/ui-label.pipe';

@Component({
  selector: 'app-objectives-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, UiLabelPipe],
  templateUrl: './objectives-page.component.html',
})
export class ObjectivesPageComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly profileApi = inject(ProfileApiService);

  readonly presets = OBJECTIVE_TYPE_PRESETS;
  readonly statuses = OBJECTIVE_STATUS_OPTIONS;

  readonly objectives = signal<ObjectiveView[]>([]);
  readonly draftObjective = signal<ObjectiveView | null>(null);
  readonly editingId = signal<string | null>(null);
  readonly pendingDeleteId = signal<string | null>(null);
  readonly isSaving = signal<boolean>(false);
  readonly feedback = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.group({
    preset: ['GANAR_MASA', [Validators.required]],
    customType: ['', [Validators.maxLength(100)]],
    targetValue: [
      null as number | null,
      [optionalPositiveNumberValidator(PROFILE_LIMITS.maxTargetValue)],
    ],
    deadline: ['', [notPastDateValidator()]],
    status: ['ACTIVO' as ObjectiveStatus, [Validators.required]],
  });

  ngOnInit(): void {
    this.loadObjectives();
  }

  loadObjectives(): void {
    this.profileApi.listObjectives().subscribe({
      next: (list) => {
        this.objectives.set(list);
        this.draftObjective.set(null);
      },
      error: () => {
        const draft = this.profileApi.loadDraft();
        if (draft) {
          const type =
            draft.objective.preset === 'OTRO'
              ? draft.objective.customType.trim() || 'OTRO'
              : draft.objective.preset;
          this.draftObjective.set({
            id: 'borrador',
            type,
            targetValue: draft.objective.targetValue,
            deadline: draft.objective.deadline || null,
            status: draft.objective.status,
          });
          this.form.patchValue({
            preset: draft.objective.preset,
            customType: draft.objective.customType,
            targetValue: draft.objective.targetValue,
            deadline: draft.objective.deadline,
            status: draft.objective.status,
          });
          this.selectPreset(draft.objective.preset);
        }
      },
    });
  }

  selectPreset(value: string): void {
    this.form.controls.preset.setValue(value);
    const customCtrl = this.form.controls.customType;
    if (value === 'OTRO') {
      customCtrl.setValidators([Validators.required, Validators.minLength(2), Validators.maxLength(100)]);
    } else {
      customCtrl.setValidators([Validators.maxLength(100)]);
    }
    customCtrl.updateValueAndValidity();
  }

  editObjective(item: ObjectiveView): void {
    this.editingId.set(item.id);
    const isPreset = this.presets.some((p) => p.value === item.type);
    this.form.patchValue({
      preset: isPreset ? item.type : 'OTRO',
      customType: isPreset ? '' : item.type,
      targetValue: item.targetValue,
      deadline: item.deadline ?? '',
      status: item.status,
    });
    this.selectPreset(isPreset ? item.type : 'OTRO');
    this.feedback.set(null);
    this.errorMessage.set(null);
  }

  cancelEdit(): void {
    this.editingId.set(null);
    this.form.reset({
      preset: 'GANAR_MASA',
      customType: '',
      targetValue: null,
      deadline: '',
      status: 'ACTIVO',
    });
  }

  saveObjective(): void {
    this.feedback.set(null);
    this.errorMessage.set(null);
    this.selectPreset(this.form.controls.preset.value ?? 'GANAR_MASA');
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.errorMessage.set('Revisa los campos del objetivo antes de guardar.');
      return;
    }

    const type =
      this.form.controls.preset.value === 'OTRO'
        ? (this.form.controls.customType.value ?? '').trim()
        : (this.form.controls.preset.value ?? 'GANAR_MASA');

    const payload: ObjectivePayload = {
      type,
      targetValue:
        this.form.controls.targetValue.value !== null &&
        this.form.controls.targetValue.value !== undefined &&
        String(this.form.controls.targetValue.value) !== ''
          ? Number(this.form.controls.targetValue.value)
          : null,
      deadline: this.form.controls.deadline.value?.trim() || null,
      status: this.form.controls.status.value ?? 'ACTIVO',
    };

    this.isSaving.set(true);
    const id = this.editingId();
    const request$ = id
      ? this.profileApi.updateObjective(id, payload)
      : this.profileApi.createObjective(payload);

    request$.subscribe({
      next: () => {
        this.isSaving.set(false);
        this.feedback.set(id ? 'Objetivo actualizado.' : 'Nuevo objetivo creado.');
        this.cancelEdit();
        this.loadObjectives();
      },
      error: (err: Error) => {
        this.isSaving.set(false);
        this.errorMessage.set(err.message);
      },
    });
  }

  get selectedPresetMeta() {
    const code = this.form.controls.preset.value;
    return this.presets.find((p) => p.value === code) ?? this.presets[0];
  }

  unitHintForType(type: string): string {
    return this.presets.find((p) => p.value === type)?.unitHint ?? '';
  }

  requestDelete(item: ObjectiveView): void {
    this.pendingDeleteId.set(item.id);
  }

  cancelDelete(): void {
    this.pendingDeleteId.set(null);
  }

  deleteObjective(item: ObjectiveView): void {
    this.errorMessage.set(null);
    this.pendingDeleteId.set(null);
    this.profileApi.deleteObjective(item.id).subscribe({
      next: () => {
        this.feedback.set('Objetivo eliminado.');
        if (this.editingId() === item.id) {
          this.cancelEdit();
        }
        this.loadObjectives();
      },
      error: (err: Error) => this.errorMessage.set(err.message),
    });
  }

  labelForType(type: string): string {
    return this.presets.find((p) => p.value === type)?.label ?? type;
  }
}


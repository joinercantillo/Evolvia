import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  ACTIVITY_LEVEL_OPTIONS,
  ActivityLevel,
  OBJECTIVE_TYPE_PRESETS,
  ObjectiveStatus,
  OnboardingDraft,
  OnboardingPayload,
  SENSITIVE_DATA_NOTICE,
} from '../../../core/models/profile.models';
import { ProfileApiService } from '../../../core/services/profile-api.service';
import { UiLabelPipe } from '../../../shared/pipes/ui-label.pipe';
import {
  PROFILE_LIMITS,
  birthDateRangeValidator,
  calculateAge,
  calculateBmi,
  notPastDateValidator,
  optionalPositiveNumberValidator,
} from '../../../core/validators/profile.validators';

interface WizardStepMeta {
  index: number;
  title: string;
  subtitle: string;
  icon: string;
}

@Component({
  selector: 'app-onboarding-wizard',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, UiLabelPipe],
  templateUrl: './onboarding-wizard.component.html',
})
export class OnboardingWizardComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly profileApi = inject(ProfileApiService);
  private readonly router = inject(Router);

  readonly steps: readonly WizardStepMeta[] = [
    { index: 1, title: 'Datos y medidas', subtitle: 'Información personal y medidas', icon: 'person' },
    { index: 2, title: 'Salud y privacidad', subtitle: 'Cuidado y consentimiento', icon: 'verified_user' },
    { index: 3, title: 'Objetivo inicial', subtitle: 'Meta principal', icon: 'track_changes' },
    { index: 4, title: 'Revisar y confirmar', subtitle: 'Verificación final', icon: 'fact_check' },
  ];

  readonly activityLevels = ACTIVITY_LEVEL_OPTIONS;
  readonly objectivePresets = OBJECTIVE_TYPE_PRESETS;
  readonly genderOptions = [
    { value: '', label: 'Prefiero no decirlo' },
    { value: 'Femenino', label: 'Femenino' },
    { value: 'Masculino', label: 'Masculino' },
    { value: 'No binario', label: 'No binario' },
    { value: 'Otro', label: 'Otro' },
  ] as const;
  readonly limits = PROFILE_LIMITS;
  readonly sensitiveNotice = SENSITIVE_DATA_NOTICE;

  readonly currentStep = signal<number>(1);
  readonly resumedDraftAt = signal<string | null>(null);
  readonly draftFeedback = signal<string | null>(null);
  readonly submitError = signal<string | null>(null);
  readonly submitSuccess = signal<string | null>(null);
  readonly isSubmitting = signal<boolean>(false);

  readonly personalForm = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(150)]],
    birthDate: ['', [Validators.required, birthDateRangeValidator()]],
    gender: ['', [Validators.maxLength(50)]],
  });

  readonly physicalForm = this.fb.group({
    heightCm: [
      null as number | null,
      [
        Validators.required,
        Validators.min(PROFILE_LIMITS.minHeightCm),
        Validators.max(PROFILE_LIMITS.maxHeightCm),
      ],
    ],
    weightKg: [
      null as number | null,
      [
        Validators.required,
        Validators.min(PROFILE_LIMITS.minWeightKg),
        Validators.max(PROFILE_LIMITS.maxWeightKg),
      ],
    ],
    activityLevel: ['MODERADA' as ActivityLevel, [Validators.required]],
    medicalConditions: ['', [Validators.maxLength(PROFILE_LIMITS.maxMedicalConditionsChars)]],
  });

  readonly consentForm = this.fb.group({
    consentAccepted: [false, [Validators.requiredTrue]],
  });

  readonly objectiveForm = this.fb.group({
    preset: ['GANAR_MASA', [Validators.required]],
    customType: ['', [Validators.maxLength(100)]],
    targetValue: [
      null as number | null,
      [optionalPositiveNumberValidator(PROFILE_LIMITS.maxTargetValue)],
    ],
    deadline: ['', [notPastDateValidator()]],
    status: ['ACTIVO' as ObjectiveStatus, [Validators.required]],
  });

  readonly progressPercent = computed(() => Math.round((this.currentStep() / this.steps.length) * 100));

  ngOnInit(): void {
    const draft = this.profileApi.loadDraft();
    if (draft) {
      this.applyDraft(draft);
      this.resumedDraftAt.set(draft.savedAt);
    } else {
      this.profileApi.getProfile().subscribe({
        next: (profile) => {
          this.personalForm.patchValue({
            name: profile.user.name ?? '',
            birthDate: profile.user.birthDate ?? '',
            gender: profile.user.gender ?? '',
          });
          if (profile.physicalProfile) {
            this.physicalForm.patchValue({
              heightCm: profile.physicalProfile.heightCm,
              weightKg: profile.physicalProfile.weightKg,
              activityLevel: profile.physicalProfile.activityLevel,
              medicalConditions: profile.physicalProfile.medicalConditions ?? '',
            });
          }
          const primaryObj = profile.objectives[0];
          if (primaryObj) {
            const isPreset = this.objectivePresets.some((p) => p.value === primaryObj.type);
            this.objectiveForm.patchValue({
              preset: isPreset ? primaryObj.type : 'OTRO',
              customType: isPreset ? '' : primaryObj.type,
              targetValue: primaryObj.targetValue,
              deadline: primaryObj.deadline ?? '',
              status: primaryObj.status,
            });
          }
        },
        error: () => {
          // Sin sesión o BFF offline: permite completar borrador en cliente sin bloquear.
        },
      });
    }
  }

  get computedAge(): number | null {
    return calculateAge(this.personalForm.controls.birthDate.value);
  }

  get computedHeightMeters(): string | null {
    const cm = this.physicalForm.controls.heightCm.value;
    if (!cm || cm < PROFILE_LIMITS.minHeightCm || cm > PROFILE_LIMITS.maxHeightCm) return null;
    return (cm / 100).toFixed(2).replace('.', ',');
  }

  get computedBmi(): number | null {
    return calculateBmi(
      this.physicalForm.controls.weightKg.value,
      this.physicalForm.controls.heightCm.value,
    );
  }

  get selectedPresetMeta() {
    const code = this.objectiveForm.controls.preset.value;
    return this.objectivePresets.find((p) => p.value === code) ?? this.objectivePresets[0];
  }

  get resolvedObjectiveType(): string {
    const preset = this.objectiveForm.controls.preset.value ?? 'GANAR_MASA';
    if (preset === 'OTRO') {
      return (this.objectiveForm.controls.customType.value ?? '').trim();
    }
    return preset;
  }

  selectObjectivePreset(value: string): void {
    this.objectiveForm.controls.preset.setValue(value);
    const customCtrl = this.objectiveForm.controls.customType;
    if (value === 'OTRO') {
      customCtrl.setValidators([
        Validators.required,
        Validators.minLength(2),
        Validators.maxLength(100),
      ]);
    } else {
      customCtrl.setValidators([Validators.maxLength(100)]);
    }
    customCtrl.updateValueAndValidity();
  }

  goToStep(step: number): void {
    if (step < 1 || step > this.steps.length) return;
    if (step > this.currentStep() && !this.validateCurrentStep()) {
      return;
    }
    this.currentStep.set(step);
    this.persistDraftSilently();
  }

  nextStep(): void {
    this.submitError.set(null);
    if (!this.validateCurrentStep()) {
      return;
    }
    if (this.currentStep() < this.steps.length) {
      this.currentStep.update((s) => s + 1);
      this.persistDraftSilently();
    }
  }

  previousStep(): void {
    this.submitError.set(null);
    if (this.currentStep() > 1) {
      this.currentStep.update((s) => s - 1);
      this.persistDraftSilently();
    }
  }

  selectActivityLevel(value: ActivityLevel): void {
    this.physicalForm.controls.activityLevel.setValue(value);
  }

  saveDraftManually(): void {
    const draft = this.buildDraft();
    this.profileApi.saveDraft(draft);
    this.draftFeedback.set('Borrador guardado. Puedes cerrar y continuar tu configuración inicial cuando quieras.');
    setTimeout(() => this.draftFeedback.set(null), 4500);
  }

  discardDraft(): void {
    this.profileApi.clearDraft();
    this.resumedDraftAt.set(null);
    this.personalForm.reset({ name: '', birthDate: '', gender: '' });
    this.physicalForm.reset({
      heightCm: null,
      weightKg: null,
      activityLevel: 'MODERADA',
      medicalConditions: '',
    });
    this.consentForm.reset({ consentAccepted: false });
    this.objectiveForm.reset({
      preset: 'GANAR_MASA',
      customType: '',
      targetValue: null,
      deadline: '',
      status: 'ACTIVO',
    });
    this.currentStep.set(1);
    this.draftFeedback.set('Borrador descartado.');
  }

  confirmAndSubmit(): void {
    this.submitError.set(null);
    this.submitSuccess.set(null);

    if (
      !this.validateStep(1) ||
      !this.validateStep(2) ||
      !this.validateStep(3)
    ) {
      this.submitError.set('Revisa los campos obligatorios antes de confirmar.');
      return;
    }

    const payload: OnboardingPayload = {
      personal: {
        name: (this.personalForm.controls.name.value ?? '').trim(),
        birthDate: this.personalForm.controls.birthDate.value ?? '',
        gender: this.normalizeOptional(this.personalForm.controls.gender.value),
      },
      physical: {
        heightCm: Number(this.physicalForm.controls.heightCm.value),
        weightKg: Number(this.physicalForm.controls.weightKg.value),
        activityLevel: this.physicalForm.controls.activityLevel.value ?? 'MODERADA',
        medicalConditions: this.normalizeOptional(
          this.physicalForm.controls.medicalConditions.value,
        ),
      },
      objective: {
        type: this.resolvedObjectiveType,
        targetValue:
          this.objectiveForm.controls.targetValue.value !== null &&
          this.objectiveForm.controls.targetValue.value !== undefined &&
          String(this.objectiveForm.controls.targetValue.value) !== ''
            ? Number(this.objectiveForm.controls.targetValue.value)
            : null,
        deadline: this.normalizeOptional(this.objectiveForm.controls.deadline.value),
        status: this.objectiveForm.controls.status.value ?? 'ACTIVO',
      },
      consentAccepted: Boolean(this.consentForm.controls.consentAccepted.value),
    };

    this.isSubmitting.set(true);
    this.profileApi.completeOnboarding(payload).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.resumedDraftAt.set(null);
        this.submitSuccess.set(
          '¡Listo! Guardamos tu perfil inicial, tus medidas y tu objetivo en EvolvIA.',
        );
        setTimeout(() => {
          void this.router.navigate(['/perfil']);
        }, 1200);
      },
      error: (err: Error) => {
        this.isSubmitting.set(false);
        this.persistDraftSilently();
        this.submitError.set(err.message);
      },
    });
  }

  activityLabel(value: string | null | undefined): string {
    return this.activityLevels.find((a) => a.value === value)?.label ?? value ?? '—';
  }

  objectiveLabel(type: string): string {
    return this.objectivePresets.find((p) => p.value === type)?.label ?? type;
  }

  private validateCurrentStep(): boolean {
    return this.validateStep(this.currentStep());
  }

  private validateStep(step: number): boolean {
    if (step === 1) {
      this.personalForm.markAllAsTouched();
      this.physicalForm.controls.heightCm.markAsTouched();
      this.physicalForm.controls.weightKg.markAsTouched();
      this.physicalForm.controls.activityLevel.markAsTouched();
      return (
        this.personalForm.valid &&
        this.physicalForm.controls.heightCm.valid &&
        this.physicalForm.controls.weightKg.valid &&
        this.physicalForm.controls.activityLevel.valid
      );
    }
    if (step === 2) {
      this.physicalForm.controls.medicalConditions.markAsTouched();
      this.consentForm.markAllAsTouched();
      return this.physicalForm.controls.medicalConditions.valid && this.consentForm.valid;
    }
    if (step === 3) {
      this.selectObjectivePreset(this.objectiveForm.controls.preset.value ?? 'GANAR_MASA');
      this.objectiveForm.markAllAsTouched();
      return this.objectiveForm.valid && this.resolvedObjectiveType.length >= 2;
    }
    return true;
  }

  private buildDraft(): OnboardingDraft {
    return {
      step: this.currentStep(),
      savedAt: new Date().toISOString(),
      personal: {
        name: this.personalForm.controls.name.value ?? '',
        birthDate: this.personalForm.controls.birthDate.value ?? '',
        gender: this.personalForm.controls.gender.value ?? '',
      },
      physical: {
        heightCm: this.physicalForm.controls.heightCm.value,
        weightKg: this.physicalForm.controls.weightKg.value,
        activityLevel: this.physicalForm.controls.activityLevel.value ?? 'MODERADA',
        medicalConditions: this.physicalForm.controls.medicalConditions.value ?? '',
      },
      objective: {
        preset: this.objectiveForm.controls.preset.value ?? 'GANAR_MASA',
        customType: this.objectiveForm.controls.customType.value ?? '',
        targetValue: this.objectiveForm.controls.targetValue.value,
        deadline: this.objectiveForm.controls.deadline.value ?? '',
        status: this.objectiveForm.controls.status.value ?? 'ACTIVO',
      },
      consentAccepted: Boolean(this.consentForm.controls.consentAccepted.value),
    };
  }

  private persistDraftSilently(): void {
    this.profileApi.saveDraft(this.buildDraft());
  }

  private applyDraft(draft: OnboardingDraft): void {
    this.personalForm.patchValue(draft.personal);
    this.physicalForm.patchValue(draft.physical);
    this.objectiveForm.patchValue(draft.objective);
    this.selectObjectivePreset(draft.objective.preset);
    this.consentForm.patchValue({ consentAccepted: draft.consentAccepted });
    this.currentStep.set(Math.min(Math.max(draft.step, 1), this.steps.length));
  }

  private normalizeOptional(raw: string | null | undefined): string | null {
    if (!raw) return null;
    const trimmed = raw.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
}


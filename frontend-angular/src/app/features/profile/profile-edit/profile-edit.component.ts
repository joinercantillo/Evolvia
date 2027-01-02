import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  ACTIVITY_LEVEL_OPTIONS,
  ActivityLevel,
  SENSITIVE_DATA_NOTICE,
  UpdateProfilePayload,
} from '../../../core/models/profile.models';
import { ProfileApiService } from '../../../core/services/profile-api.service';
import {
  PROFILE_LIMITS,
  birthDateRangeValidator,
  calculateAge,
  calculateBmi,
} from '../../../core/validators/profile.validators';

@Component({
  selector: 'app-profile-edit',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './profile-edit.component.html',
})
export class ProfileEditComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly profileApi = inject(ProfileApiService);

  readonly activityLevels = ACTIVITY_LEVEL_OPTIONS;
  readonly genderOptions = [
    { value: '', label: 'Prefiero no decirlo' },
    { value: 'Femenino', label: 'Femenino' },
    { value: 'Masculino', label: 'Masculino' },
    { value: 'No binario', label: 'No binario' },
    { value: 'Otro', label: 'Otro' },
  ] as const;
  readonly limits = PROFILE_LIMITS;
  readonly sensitiveNotice = SENSITIVE_DATA_NOTICE;

  readonly isLoading = signal<boolean>(false);
  readonly isSaving = signal<boolean>(false);
  readonly feedback = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(150)]],
    birthDate: ['', [Validators.required, birthDateRangeValidator()]],
    gender: ['', [Validators.maxLength(50)]],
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

  ngOnInit(): void {
    this.isLoading.set(true);
    this.profileApi.getProfile().subscribe({
      next: (profile) => {
        this.isLoading.set(false);
        this.form.patchValue({
          name: profile.user.name ?? '',
          birthDate: profile.user.birthDate ?? '',
          gender: profile.user.gender ?? '',
          heightCm: profile.physicalProfile?.heightCm ?? null,
          weightKg: profile.physicalProfile?.weightKg ?? null,
          activityLevel: profile.physicalProfile?.activityLevel ?? 'MODERADA',
          medicalConditions: profile.physicalProfile?.medicalConditions ?? '',
        });
      },
      error: () => {
        this.isLoading.set(false);
        const draft = this.profileApi.loadDraft();
        if (draft) {
          this.form.patchValue({
            name: draft.personal.name,
            birthDate: draft.personal.birthDate,
            gender: draft.personal.gender,
            heightCm: draft.physical.heightCm,
            weightKg: draft.physical.weightKg,
            activityLevel: draft.physical.activityLevel,
            medicalConditions: draft.physical.medicalConditions,
          });
        }
      },
    });
  }

  get computedAge(): number | null {
    return calculateAge(this.form.controls.birthDate.value);
  }

  get computedBmi(): number | null {
    return calculateBmi(this.form.controls.weightKg.value, this.form.controls.heightCm.value);
  }

  saveChanges(): void {
    this.feedback.set(null);
    this.errorMessage.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.errorMessage.set('Corrige los campos resaltados antes de guardar.');
      return;
    }

    const payload: UpdateProfilePayload = {
      personal: {
        name: (this.form.controls.name.value ?? '').trim(),
        birthDate: this.form.controls.birthDate.value ?? '',
        gender: this.normalizeOptional(this.form.controls.gender.value),
      },
      physical: {
        heightCm: Number(this.form.controls.heightCm.value),
        weightKg: Number(this.form.controls.weightKg.value),
        activityLevel: this.form.controls.activityLevel.value ?? 'MODERADA',
        medicalConditions: this.normalizeOptional(this.form.controls.medicalConditions.value),
      },
    };

    this.isSaving.set(true);
    this.profileApi.updateProfile(payload).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.feedback.set('Cambios guardados correctamente en tu perfil físico.');
      },
      error: (err: Error) => {
        this.isSaving.set(false);
        this.errorMessage.set(err.message);
      },
    });
  }

  private normalizeOptional(raw: string | null | undefined): string | null {
    if (!raw) return null;
    const trimmed = raw.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
}


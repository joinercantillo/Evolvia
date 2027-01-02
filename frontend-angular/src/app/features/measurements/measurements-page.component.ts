import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { forkJoin } from 'rxjs';
import {
  CHART_METRIC_OPTIONS,
  ChartMetricOption,
  CreateMeasurementPayload,
  MEASUREMENT_LIMITS,
  MeasurementMetricKey,
  MeasurementView,
} from '../../core/models/measurements.models';
import { MeasurementsApiService } from '../../core/services/measurements-api.service';
import { MeasurementChartComponent } from './measurement-chart.component';

function todayIsoLocal(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseOptionalMeasure(raw: unknown): number | null {
  if (raw === null || raw === undefined) {
    return null;
  }
  if (typeof raw === 'string' && raw.trim() === '') {
    return null;
  }
  const num = Number(raw);
  return Number.isFinite(num) ? num : null;
}

export function notFutureDateValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = control.value;
    if (typeof raw !== 'string' || !raw.trim()) {
      return null;
    }
    return raw > todayIsoLocal() ? { futureDate: true } : null;
  };
}

export function optionalRangeValidator(min: number, max: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = control.value;
    if (raw === null || raw === undefined || (typeof raw === 'string' && raw.trim() === '')) {
      return null;
    }
    const num = Number(raw);
    if (!Number.isFinite(num)) {
      return { invalidNumber: true };
    }
    if (num < min || num > max) {
      return { outOfRange: { min, max } };
    }
    return null;
  };
}

export function atLeastOneMeasureValidator(): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const w = parseOptionalMeasure(group.get('weightKg')?.value);
    const bf = parseOptionalMeasure(group.get('bodyFatPercentage')?.value);
    const waist = parseOptionalMeasure(group.get('waistCircumferenceCm')?.value);
    const hip = parseOptionalMeasure(group.get('hipCircumferenceCm')?.value);
    return w === null && bf === null && waist === null && hip === null
      ? { atLeastOneMeasure: true }
      : null;
  };
}

@Component({
  selector: 'app-measurements-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MeasurementChartComponent],
  templateUrl: './measurements-page.component.html',
})
export class MeasurementsPageComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(MeasurementsApiService);

  readonly limits = MEASUREMENT_LIMITS;
  readonly metricOptions = CHART_METRIC_OPTIONS;
  readonly maxDate = todayIsoLocal();

  readonly measurements = signal<MeasurementView[]>([]);
  readonly latestMeasurement = signal<MeasurementView | null>(null);
  readonly selectedMetricKey = signal<MeasurementMetricKey>('weightKg');
  readonly activePeriodPreset = signal<'ALL' | '30D' | '90D' | 'YEAR' | 'CUSTOM'>('ALL');
  readonly measurementsDesc = computed(() => [...this.measurements()].reverse());

  readonly isLoading = signal<boolean>(true);
  readonly isSaving = signal<boolean>(false);
  readonly feedback = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly filterError = signal<string | null>(null);

  readonly selectedMetric = computed<ChartMetricOption>(
    () => this.metricOptions.find((m) => m.key === this.selectedMetricKey()) ?? this.metricOptions[0],
  );

  readonly form = this.fb.group(
    {
      date: [todayIsoLocal(), [Validators.required, notFutureDateValidator()]],
      weightKg: [
        null as number | string | null,
        [optionalRangeValidator(MEASUREMENT_LIMITS.minWeightKg, MEASUREMENT_LIMITS.maxWeightKg)],
      ],
      bodyFatPercentage: [
        null as number | string | null,
        [optionalRangeValidator(MEASUREMENT_LIMITS.minBodyFat, MEASUREMENT_LIMITS.maxBodyFat)],
      ],
      waistCircumferenceCm: [
        null as number | string | null,
        [optionalRangeValidator(MEASUREMENT_LIMITS.minCircumferenceCm, MEASUREMENT_LIMITS.maxCircumferenceCm)],
      ],
      hipCircumferenceCm: [
        null as number | string | null,
        [optionalRangeValidator(MEASUREMENT_LIMITS.minCircumferenceCm, MEASUREMENT_LIMITS.maxCircumferenceCm)],
      ],
    },
    { validators: [atLeastOneMeasureValidator()] },
  );

  readonly filterForm = this.fb.group({
    from: [''],
    to: [''],
  });

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    const from = this.filterForm.controls.from.value?.trim() || null;
    const to = this.filterForm.controls.to.value?.trim() || null;

    forkJoin({
      history: this.api.listMeasurements({ from, to }),
      latest: this.api.getLatestMeasurement(),
    }).subscribe({
      next: ({ history, latest }) => {
        this.measurements.set(history.items);
        this.latestMeasurement.set(latest.measurement);
        this.isLoading.set(false);
      },
      error: (err: Error) => {
        this.errorMessage.set(err.message);
        this.isLoading.set(false);
      },
    });
  }

  submitMeasurement(): void {
    this.feedback.set(null);
    this.errorMessage.set(null);
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      if (this.form.hasError('atLeastOneMeasure')) {
        this.errorMessage.set('Ingresa al menos una medida corporal para guardar.');
      } else {
        this.errorMessage.set('Revisa los valores ingresados antes de guardar la medición.');
      }
      return;
    }

    const payload: CreateMeasurementPayload = {
      date: this.form.controls.date.value ?? todayIsoLocal(),
      weightKg: parseOptionalMeasure(this.form.controls.weightKg.value),
      bodyFatPercentage: parseOptionalMeasure(this.form.controls.bodyFatPercentage.value),
      waistCircumferenceCm: parseOptionalMeasure(this.form.controls.waistCircumferenceCm.value),
      hipCircumferenceCm: parseOptionalMeasure(this.form.controls.hipCircumferenceCm.value),
    };

    this.isSaving.set(true);
    this.api.createMeasurement(payload).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.feedback.set('Nueva medición registrada en tu historial corporal.');
        this.form.reset({
          date: todayIsoLocal(),
          weightKg: null,
          bodyFatPercentage: null,
          waistCircumferenceCm: null,
          hipCircumferenceCm: null,
        });
        this.loadData();
      },
      error: (err: Error) => {
        this.isSaving.set(false);
        this.errorMessage.set(err.message);
      },
    });
  }

  applyPeriodPreset(preset: 'ALL' | '30D' | '90D' | 'YEAR'): void {
    this.filterError.set(null);
    this.activePeriodPreset.set(preset);
    const today = todayIsoLocal();

    if (preset === 'ALL') {
      this.filterForm.setValue({ from: '', to: '' });
    } else if (preset === '30D') {
      this.filterForm.setValue({ from: daysAgoIso(30), to: today });
    } else if (preset === '90D') {
      this.filterForm.setValue({ from: daysAgoIso(90), to: today });
    } else {
      this.filterForm.setValue({ from: `${new Date().getFullYear()}-01-01`, to: today });
    }

    this.loadData();
  }

  applyCustomFilter(): void {
    this.filterError.set(null);
    const from = this.filterForm.controls.from.value?.trim() || '';
    const to = this.filterForm.controls.to.value?.trim() || '';

    if (from && to && from > to) {
      this.filterError.set('La fecha inicial no puede ser posterior a la fecha final.');
      return;
    }

    this.activePeriodPreset.set(from || to ? 'CUSTOM' : 'ALL');
    this.loadData();
  }

  selectMetric(key: MeasurementMetricKey): void {
    this.selectedMetricKey.set(key);
  }

  previewWaistToHipRatio(): string | null {
    const waist = parseOptionalMeasure(this.form.controls.waistCircumferenceCm.value);
    const hip = parseOptionalMeasure(this.form.controls.hipCircumferenceCm.value);
    if (waist === null || hip === null || hip <= 0) {
      return null;
    }
    return (waist / hip).toFixed(2);
  }

  formatCell(value: number | null, unit: string): string {
    if (value === null || value === undefined) {
      return '—';
    }
    return unit === 'ratio' ? value.toFixed(2) : `${value} ${unit}`;
  }
}

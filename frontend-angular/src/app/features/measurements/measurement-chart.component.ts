import { CommonModule } from '@angular/common';
import { Component, computed, input, signal } from '@angular/core';
import { MeasurementMetricKey, MeasurementView } from '../../core/models/measurements.models';

export interface ChartPoint {
  index: number;
  id: number;
  date: string;
  value: number;
  x: number;
  y: number;
}

@Component({
  selector: 'app-measurement-chart',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="space-y-3">
      @if (points().length === 0) {
        <div
          class="flex flex-col items-center justify-center rounded-xl border border-dashed border-outline-variant bg-surface-container/40 px-6 py-10 text-center"
        >
          <span class="material-symbols-outlined mb-2 text-3xl text-on-surface-variant">show_chart</span>
          <p class="text-sm font-semibold text-on-surface">Sin datos registrados para {{ label() }}</p>
          <p class="mt-1 text-xs text-on-surface-variant">
            Si un día no registraste esta medida, simplemente la dejamos sin marcar en la gráfica.
          </p>
        </div>
      } @else {
        <div class="relative overflow-x-auto rounded-xl border border-outline-variant/80 bg-surface-container p-4">
          <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span
                class="h-2.5 w-2.5 rounded-full"
                [style.background-color]="color()"
                aria-hidden="true"
              ></span>
              <span class="text-xs font-semibold text-on-surface">{{ label() }}</span>
              <span class="rounded-md bg-surface-container-high px-2 py-0.5 font-mono text-[11px] text-on-surface-variant">
                {{ points().length }} {{ points().length === 1 ? 'registro' : 'registros' }}
              </span>
            </div>

            @if (activePoint(); as pt) {
              <div
                class="flex items-center gap-2 rounded-lg border border-outline-variant bg-surface-container-low px-2.5 py-1 font-mono text-xs tabular-nums"
              >
                <span class="text-on-surface-variant">{{ pt.date }}</span>
                <span class="font-bold" [style.color]="color()">{{ formatValue(pt.value) }}</span>
              </div>
            }
          </div>

          <svg
            [attr.viewBox]="'0 0 ' + width + ' ' + height"
            class="h-56 w-full min-w-[320px] select-none"
            role="img"
            [attr.aria-label]="'Gráfica de evolución de ' + label() + ' con ' + points().length + ' puntos'"
          >
            <!-- Horizontal gridlines & Y labels -->
            @for (tick of yTicks(); track tick.y) {
              <line
                [attr.x1]="padLeft"
                [attr.x2]="width - padRight"
                [attr.y1]="tick.y"
                [attr.y2]="tick.y"
                stroke="currentColor"
                class="text-outline-variant/40"
                stroke-dasharray="4 4"
                stroke-width="1"
              />
              <text
                [attr.x]="padLeft - 8"
                [attr.y]="tick.y + 4"
                text-anchor="end"
                class="fill-on-surface-variant font-mono text-[10px]"
              >
                {{ tick.label }}
              </text>
            }

            <!-- Disconnected polyline segments (null breaks the line, never interpolated as 0) -->
            @for (segment of polylineSegments(); track $index) {
              <polyline
                [attr.points]="segment"
                fill="none"
                [attr.stroke]="color()"
                stroke-width="2.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            }

            <!-- Recorded data points (including exact 0 values, excluding nulls) -->
            @for (pt of points(); track pt.id) {
              <circle
                [attr.cx]="pt.x"
                [attr.cy]="pt.y"
                [attr.r]="activePoint()?.id === pt.id ? 6 : 4.5"
                [attr.fill]="color()"
                stroke="#0f172a"
                stroke-width="2"
                tabindex="0"
                class="cursor-pointer transition-all duration-150 focus:outline-none"
                [attr.aria-label]="pt.date + ': ' + formatValue(pt.value)"
                (mouseenter)="activePoint.set(pt)"
                (focus)="activePoint.set(pt)"
                (mouseleave)="activePoint.set(null)"
                (blur)="activePoint.set(null)"
              >
                <title>{{ pt.date }} · {{ formatValue(pt.value) }}</title>
              </circle>
            }

            <!-- X axis date labels -->
            @for (labelTick of xLabels(); track labelTick.x) {
              <text
                [attr.x]="labelTick.x"
                [attr.y]="height - 8"
                text-anchor="middle"
                class="fill-on-surface-variant font-mono text-[10px]"
              >
                {{ labelTick.label }}
              </text>
            }
          </svg>

          @if (missingCount() > 0) {
            <p class="mt-2 flex items-center gap-1.5 text-[11px] text-on-surface-variant">
              <span class="material-symbols-outlined text-sm text-secondary">info</span>
              <span>
                {{ missingCount() }}
                {{ missingCount() === 1 ? 'medición no incluye' : 'mediciones no incluyen' }}
                esta medida; esos días se dejan en blanco para mostrar tu progreso real.
              </span>
            </p>
          }
        </div>
      }
    </div>
  `,
})
export class MeasurementChartComponent {
  readonly measurements = input.required<MeasurementView[]>();
  readonly metric = input.required<MeasurementMetricKey>();
  readonly label = input.required<string>();
  readonly unit = input.required<string>();
  readonly color = input<string>('#4ade80');

  readonly width = 640;
  readonly height = 220;
  readonly padLeft = 48;
  readonly padRight = 20;
  readonly padTop = 18;
  readonly padBottom = 30;

  readonly activePoint = signal<ChartPoint | null>(null);

  private readonly rawValues = computed(() =>
    this.measurements().map((m) => ({
      id: m.id,
      date: m.date,
      value: m[this.metric()],
    })),
  );

  readonly missingCount = computed(
    () => this.rawValues().filter((entry) => entry.value === null || entry.value === undefined).length,
  );

  private readonly yBounds = computed(() => {
    const valid = this.rawValues()
      .map((entry) => entry.value)
      .filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v));

    if (valid.length === 0) {
      return { min: 0, max: 100 };
    }
    const rawMin = Math.min(...valid);
    const rawMax = Math.max(...valid);
    if (rawMin === rawMax) {
      const margin = rawMin === 0 ? 10 : Math.max(1, Math.abs(rawMin) * 0.1);
      return { min: Math.max(0, rawMin - margin), max: rawMax + margin };
    }
    const padding = (rawMax - rawMin) * 0.12;
    return {
      min: Math.max(0, rawMin - padding),
      max: rawMax + padding,
    };
  });

  readonly points = computed<ChartPoint[]>(() => {
    const entries = this.rawValues();
    const total = entries.length;
    if (total === 0) {
      return [];
    }
    const { min, max } = this.yBounds();
    const plotW = this.width - this.padLeft - this.padRight;
    const plotH = this.height - this.padTop - this.padBottom;
    const span = max - min || 1;

    const result: ChartPoint[] = [];
    entries.forEach((entry, index) => {
      if (entry.value === null || entry.value === undefined) {
        return;
      }
      const x = total === 1 ? this.padLeft + plotW / 2 : this.padLeft + (index / (total - 1)) * plotW;
      const y = this.padTop + ((max - entry.value) / span) * plotH;
      result.push({
        index,
        id: entry.id,
        date: entry.date,
        value: entry.value,
        x: Math.round(x * 10) / 10,
        y: Math.round(y * 10) / 10,
      });
    });
    return result;
  });

  readonly polylineSegments = computed<string[]>(() => {
    const entries = this.rawValues();
    const pointByIndex = new Map(this.points().map((pt) => [pt.index, pt]));
    const segments: string[] = [];
    let current: ChartPoint[] = [];

    entries.forEach((_, index) => {
      const pt = pointByIndex.get(index);
      if (pt) {
        current.push(pt);
      } else {
        if (current.length >= 2) {
          segments.push(current.map((p) => `${p.x},${p.y}`).join(' '));
        }
        current = [];
      }
    });

    if (current.length >= 2) {
      segments.push(current.map((p) => `${p.x},${p.y}`).join(' '));
    }
    return segments;
  });

  readonly yTicks = computed(() => {
    const { min, max } = this.yBounds();
    const plotH = this.height - this.padTop - this.padBottom;
    const steps = 3;
    const ticks: { y: number; label: string }[] = [];
    for (let i = 0; i <= steps; i += 1) {
      const ratio = i / steps;
      const val = max - ratio * (max - min);
      const y = Math.round((this.padTop + ratio * plotH) * 10) / 10;
      ticks.push({
        y,
        label: Number.isInteger(val) ? String(val) : val.toFixed(1),
      });
    }
    return ticks;
  });

  readonly xLabels = computed(() => {
    const entries = this.rawValues();
    const total = entries.length;
    if (total === 0) {
      return [];
    }
    const plotW = this.width - this.padLeft - this.padRight;
    if (total === 1) {
      return [{ x: this.padLeft + plotW / 2, label: entries[0].date.slice(5) }];
    }
    const maxLabels = 5;
    const step = Math.max(1, Math.ceil((total - 1) / (maxLabels - 1)));
    const indices = new Set<number>([0, total - 1]);
    for (let i = step; i < total - 1; i += step) {
      indices.add(i);
    }
    return Array.from(indices)
      .sort((a, b) => a - b)
      .map((index) => ({
        x: Math.round((this.padLeft + (index / (total - 1)) * plotW) * 10) / 10,
        label: entries[index].date.slice(5),
      }));
  });

  formatValue(value: number): string {
    const unit = this.unit();
    return unit === 'ratio' ? value.toFixed(2) : `${value} ${unit}`;
  }
}

import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { MeasurementView } from '../../core/models/measurements.models';
import { MeasurementsApiService } from '../../core/services/measurements-api.service';
import { MeasurementsPageComponent, parseOptionalMeasure } from './measurements-page.component';

describe('MeasurementsPageComponent', () => {
  const sampleMeasurements: MeasurementView[] = [
    {
      id: 1,
      userId: 1,
      date: '2026-11-01',
      weightKg: 76.0,
      bodyFatPercentage: 18.0,
      waistCircumferenceCm: 83.0,
      hipCircumferenceCm: 98.0,
      waistToHipRatio: 0.85,
      progressRecords: [],
    },
    {
      id: 2,
      userId: 1,
      date: '2026-11-15',
      weightKg: 75.2,
      bodyFatPercentage: null,
      waistCircumferenceCm: null,
      hipCircumferenceCm: null,
      waistToHipRatio: null,
      progressRecords: [],
    },
    {
      id: 3,
      userId: 1,
      date: '2026-12-01',
      weightKg: 74.5,
      bodyFatPercentage: 0,
      waistCircumferenceCm: 81.2,
      hipCircumferenceCm: 96.5,
      waistToHipRatio: 0.84,
      progressRecords: [],
    },
    {
      id: 4,
      userId: 1,
      date: '2026-12-15',
      weightKg: 74.0,
      bodyFatPercentage: 16.5,
      waistCircumferenceCm: 80.5,
      hipCircumferenceCm: 96.0,
      waistToHipRatio: 0.84,
      progressRecords: [],
    },
  ];

  function createApiMock(items: MeasurementView[] = sampleMeasurements) {
    return {
      listMeasurements: vi.fn().mockReturnValue(
        of({ userId: 1, from: null, to: null, count: items.length, items }),
      ),
      getLatestMeasurement: vi.fn().mockReturnValue(
        of({ userId: 1, measurement: items.length > 0 ? items[items.length - 1] : null }),
      ),
      createMeasurement: vi.fn().mockReturnValue(of(sampleMeasurements[0])),
      listProgress: vi.fn().mockReturnValue(of({ userId: 1, from: null, to: null, indicator: null, count: 0, items: [] })),
    };
  }

  it('distingue null de 0 en tabla, KPIs y gráfica SVG (rompe la línea en null, grafica 0)', async () => {
    const apiMock = createApiMock();
    await TestBed.configureTestingModule({
      imports: [MeasurementsPageComponent],
      providers: [{ provide: MeasurementsApiService, useValue: apiMock }],
    }).compileComponents();

    const fixture = TestBed.createComponent(MeasurementsPageComponent);
    fixture.detectChanges();

    // Seleccionar indicador % Grasa donde índice 1 es null e índice 2 es 0
    fixture.componentInstance.selectMetric('bodyFatPercentage');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const circles = el.querySelectorAll('svg circle');
    const polylines = el.querySelectorAll('svg polyline');

    // Solo 3 puntos graficados (id 1=18.0, id 3=0, id 4=16.5); el null (id 2) NO se grafica
    expect(circles.length).toBe(3);
    // Índice 0 solo (no forma segmento), índice 1 null (rompe), índices 2-3 forman 1 segmento
    expect(polylines.length).toBe(1);
    // El valor 0 sí aparece en la tabla como "0 %" y el null como "—"
    expect(el.textContent).toContain('0 %');
    expect(el.textContent).toContain('—');
    expect(el.textContent).toContain('1 medición no incluye este indicador');
  });

  it('muestra estado vacío cuando el usuario aún no tiene mediciones', async () => {
    const apiMock = createApiMock([]);
    await TestBed.configureTestingModule({
      imports: [MeasurementsPageComponent],
      providers: [{ provide: MeasurementsApiService, useValue: apiMock }],
    }).compileComponents();

    const fixture = TestBed.createComponent(MeasurementsPageComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('No hay mediciones en este periodo');
    expect(el.textContent).toContain('Sin registro');
  });

  it('muestra estado de error cuando falla la API', async () => {
    const apiMock = createApiMock([]);
    apiMock.listMeasurements.mockReturnValue(throwError(() => new Error('Fallo de red simulado')));
    await TestBed.configureTestingModule({
      imports: [MeasurementsPageComponent],
      providers: [{ provide: MeasurementsApiService, useValue: apiMock }],
    }).compileComponents();

    const fixture = TestBed.createComponent(MeasurementsPageComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Fallo de red simulado');
  });

  it('valida el formulario reactivo y envía null para campos vacíos y 0 para cero explícito', async () => {
    const apiMock = createApiMock([]);
    await TestBed.configureTestingModule({
      imports: [MeasurementsPageComponent],
      providers: [{ provide: MeasurementsApiService, useValue: apiMock }],
    }).compileComponents();

    const fixture = TestBed.createComponent(MeasurementsPageComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    // Sin medidas -> inválido
    comp.submitMeasurement();
    expect(comp.form.hasError('atLeastOneMeasure')).toBe(true);
    expect(apiMock.createMeasurement).not.toHaveBeenCalled();

    // Fecha futura -> inválido
    comp.form.patchValue({ date: '2099-01-01', weightKg: 70 });
    comp.submitMeasurement();
    expect(comp.form.controls.date.hasError('futureDate')).toBe(true);
    expect(apiMock.createMeasurement).not.toHaveBeenCalled();

    // Peso fuera de rango -> inválido
    comp.form.patchValue({ date: '2026-12-20', weightKg: 5 });
    comp.submitMeasurement();
    expect(comp.form.controls.weightKg.hasError('outOfRange')).toBe(true);
    expect(apiMock.createMeasurement).not.toHaveBeenCalled();

    // Válido con porcentaje_grasa = 0 y cintura/cadera vacíos (null)
    comp.form.patchValue({
      date: '2026-12-20',
      weightKg: 74.5,
      bodyFatPercentage: 0,
      waistCircumferenceCm: '',
      hipCircumferenceCm: null,
    });
    comp.submitMeasurement();
    expect(apiMock.createMeasurement).toHaveBeenCalledWith({
      date: '2026-12-20',
      weightKg: 74.5,
      bodyFatPercentage: 0,
      waistCircumferenceCm: null,
      hipCircumferenceCm: null,
    });
  });

  it('valida rango invertido en el filtro de fechas y aplica presets', async () => {
    const apiMock = createApiMock();
    await TestBed.configureTestingModule({
      imports: [MeasurementsPageComponent],
      providers: [{ provide: MeasurementsApiService, useValue: apiMock }],
    }).compileComponents();

    const fixture = TestBed.createComponent(MeasurementsPageComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    comp.filterForm.setValue({ from: '2026-12-31', to: '2026-11-01' });
    comp.applyCustomFilter();
    expect(comp.filterError()).toContain('no puede ser posterior');

    comp.applyPeriodPreset('30D');
    expect(comp.activePeriodPreset()).toBe('30D');
    expect(apiMock.listMeasurements).toHaveBeenCalledTimes(2);

    expect(parseOptionalMeasure('')).toBeNull();
    expect(parseOptionalMeasure(0)).toBe(0);
    expect(parseOptionalMeasure('0')).toBe(0);
  });
});

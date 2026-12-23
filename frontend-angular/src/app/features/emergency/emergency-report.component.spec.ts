import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EmergencyReportComponent } from './emergency-report.component';
import { EmergencyApiService } from '../../core/services/emergency-api.service';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

type EmergencyApiMock = {
  getStaticProtocol: any;
  reportEmergency: any;
};

describe('EmergencyReportComponent', () => {
  let component: EmergencyReportComponent;
  let fixture: ComponentFixture<EmergencyReportComponent>;
  let emergencyApi: EmergencyApiMock;

  beforeEach(() => {
    const apiSpy = {
      getStaticProtocol: vi.fn().mockReturnValue(of({
        title: 'Protocolo',
        message: 'Detén el ejercicio',
        steps: ['1. Detén'],
        contactEmergencyServices: true,
        trainerMayNotRespond: true,
      })),
      reportEmergency: vi.fn(),
    };

    TestBed.configureTestingModule({
      imports: [EmergencyReportComponent],
      providers: [{ provide: EmergencyApiService, useValue: apiSpy }],
    });

    fixture = TestBed.createComponent(EmergencyReportComponent);
    component = fixture.componentInstance;
    emergencyApi = TestBed.inject(EmergencyApiService) as any;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load protocol on init', async () => {
    fixture.detectChanges();
    await new Promise<void>((resolve) => setTimeout(resolve));

    expect(component.protocol()).toBeTruthy();
    expect(component.protocol()!.title).toBe('Protocolo');
  });

  it('should select emergency type', () => {
    component.selectType('EMERGENCIA');
    expect(component.selectedType()).toBe('EMERGENCIA');
  });

  it('should not submit without type', () => {
    component.submitReport();
    expect(emergencyApi.reportEmergency).not.toHaveBeenCalled();
  });

  it('should report emergency and set result', async () => {
    component.selectType('DOLORE');
    emergencyApi.reportEmergency.mockReturnValue(of({
      eventId: 1,
      status: 'CREATED',
      deliveryStatus: 'PENDING_DELIVERY',
      message: 'Evento registrado',
      trainerMayNotRespond: true,
      protocol: {
        title: 'Protocolo',
        message: 'Detén el ejercicio',
        steps: ['1. Detén'],
        contactEmergencyServices: true,
        trainerMayNotRespond: true,
      },
    }));

    await component.submitReport();

    expect(emergencyApi.reportEmergency).toHaveBeenCalled();
    expect(component.result()!.eventId).toBe(1);
    expect(component.submitting()).toBe(false);
  });

  it('should set error when report fails', async () => {
    component.selectType('EMERGENCIA');
    emergencyApi.reportEmergency.mockReturnValue(
      throwError(() => new Error('Core no disponible'))
    );

    await component.submitReport();

    expect(component.error()).toContain('Core no disponible');
    expect(component.submitting()).toBe(false);
  });
});

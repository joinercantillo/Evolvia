import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { OnboardingDraft } from '../../../core/models/profile.models';
import { ProfileApiService } from '../../../core/services/profile-api.service';
import { OnboardingWizardComponent } from './onboarding-wizard.component';

describe('OnboardingWizardComponent (HU-005)', () => {
  let savedDraft: OnboardingDraft | null = null;
  const mockApi = {
    getProfile: vi.fn(),
    completeOnboarding: vi.fn(),
    saveDraft: vi.fn((d: OnboardingDraft) => {
      savedDraft = d;
    }),
    loadDraft: vi.fn(() => savedDraft),
    clearDraft: vi.fn(() => {
      savedDraft = null;
    }),
  };

  beforeEach(async () => {
    savedDraft = null;
    vi.clearAllMocks();
    mockApi.getProfile.mockReturnValue(
      of({
        user: {
          id: '1',
          name: 'Laura Gómez',
          email: 'laura@evolvia.dev',
          role: 'ATLETA',
          birthDate: '1998-05-10',
          age: 28,
          gender: null,
          registrationDate: '2026-12-14',
        },
        physicalProfile: null,
        objectives: [],
        onboardingCompleted: false,
        sensitiveDataNotice: 'Aviso',
      }),
    );

    await TestBed.configureTestingModule({
      imports: [OnboardingWizardComponent],
      providers: [provideRouter([]), { provide: ProfileApiService, useValue: mockApi }],
    }).compileComponents();
  });

  it('impide avanzar al paso 2 si faltan campos obligatorios y bloquea el paso 2 sin consentimiento', () => {
    const fixture = TestBed.createComponent(OnboardingWizardComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    // Paso 1: falta estatura y peso
    comp.nextStep();
    expect(comp.currentStep()).toBe(1);

    // Paso 1: permite talla baja (ej. 70 cm y 18 kg) y rechaza valores clínicamente imposibles
    comp.physicalForm.patchValue({ heightCm: 20, weightKg: 5, activityLevel: 'MODERADA' });
    comp.nextStep();
    expect(comp.currentStep()).toBe(1);

    comp.physicalForm.patchValue({ heightCm: 70, weightKg: 18, activityLevel: 'MODERADA' });
    comp.nextStep();
    expect(comp.currentStep()).toBe(2);

    // Paso 2: sin consentimiento no puede avanzar al paso 3
    comp.nextStep();
    expect(comp.currentStep()).toBe(2);

    comp.consentForm.patchValue({ consentAccepted: true });
    comp.nextStep();
    expect(comp.currentStep()).toBe(3);
  });

  it('guarda borrador, permite reanudar y envía onboarding completo en el paso 4', () => {
    mockApi.completeOnboarding.mockReturnValue(
      of({
        user: {
          id: '1',
          name: 'Laura Gómez',
          email: 'laura@evolvia.dev',
          role: 'ATLETA',
          birthDate: '1998-05-10',
          age: 28,
          gender: 'Femenino',
          registrationDate: '2026-12-14',
        },
        physicalProfile: {
          id: '10',
          heightCm: 165,
          weightKg: 68,
          activityLevel: 'MODERADA',
          medicalConditions: null,
          bmi: 24.98,
        },
        objectives: [
          { id: '20', type: 'GANAR_MASA', targetValue: 72, deadline: '2099-03-15', status: 'ACTIVO' },
        ],
        onboardingCompleted: true,
        sensitiveDataNotice: 'Aviso',
      }),
    );

    const fixture = TestBed.createComponent(OnboardingWizardComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    comp.personalForm.patchValue({ gender: 'Femenino' });
    comp.physicalForm.patchValue({ heightCm: 165, weightKg: 68, activityLevel: 'MODERADA' });
    comp.saveDraftManually();
    expect(mockApi.saveDraft).toHaveBeenCalled();

    comp.nextStep();
    comp.consentForm.patchValue({ consentAccepted: true });
    comp.nextStep();
    comp.objectiveForm.patchValue({ targetValue: 72, deadline: '2099-03-15' });
    comp.nextStep();
    expect(comp.currentStep()).toBe(4);

    comp.confirmAndSubmit();
    expect(mockApi.completeOnboarding).toHaveBeenCalledWith(
      expect.objectContaining({
        consentAccepted: true,
        physical: expect.objectContaining({ heightCm: 165, weightKg: 68, activityLevel: 'MODERADA' }),
        objective: expect.objectContaining({ type: 'GANAR_MASA', targetValue: 72, status: 'ACTIVO' }),
      }),
    );
  });
});


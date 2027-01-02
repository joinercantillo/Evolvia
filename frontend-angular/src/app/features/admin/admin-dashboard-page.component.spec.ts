import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { DashboardApiService } from '../../core/services/dashboard-api.service';
import { ExercisesApiService } from '../../core/services/exercises-api.service';
import { LimitationsApiService } from '../../core/services/limitations-api.service';
import { AdminDashboardPageComponent } from './admin-dashboard-page.component';

describe('AdminDashboardPageComponent', () => {
  const dashboardMock = { getAdminDashboard: vi.fn() };
  const exercisesMock = { listExercises: vi.fn() };
  const limitationsMock = { listContraindications: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    dashboardMock.getAdminDashboard.mockReturnValue(
      of({
        role: 'ADMIN',
        userId: '3',
        catalogExercisesCount: 12,
        contraindicationsCount: 2,
        ownProgramsCount: 1,
        inheritedPortals: ['athlete', 'trainer', 'admin'],
        partialFailures: [],
        generatedAt: 't',
      }),
    );
    exercisesMock.listExercises.mockReturnValue(of({ items: [] }));
    limitationsMock.listContraindications.mockReturnValue(of({ items: [] }));

    await TestBed.configureTestingModule({
      imports: [AdminDashboardPageComponent],
      providers: [
        provideRouter([]),
        { provide: DashboardApiService, useValue: dashboardMock },
        { provide: ExercisesApiService, useValue: exercisesMock },
        { provide: LimitationsApiService, useValue: limitationsMock },
      ],
    }).compileComponents();
  });

  it('muestra métricas reales del BFF y navega entre subpaneles internos', () => {
    const fixture = TestBed.createComponent(AdminDashboardPageComponent);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('12');

    fixture.componentInstance.selectTab('catalogo');
    fixture.detectChanges();
    expect(exercisesMock.listExercises).toHaveBeenCalled();
    expect(limitationsMock.listContraindications).toHaveBeenCalled();

    fixture.componentInstance.selectTab('operacion');
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Usuarios y Roles');
    expect(text).toContain('Próximamente');
    expect(text).not.toContain('HU-030');
  });
});

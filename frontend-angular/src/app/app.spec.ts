import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { AuthApiService } from './core/services/auth-api.service';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), provideHttpClient()],
    }).compileComponents();
  });

  it('debe crear el shell principal de EVOLVIA con logo oficial y navegación completa de atleta', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const logo = compiled.querySelector('img[alt="EvolvIA"]');
    expect(logo).not.toBeNull();
    expect(compiled.textContent).toContain('Mi Perfil Físico y Salud');
    expect(compiled.textContent).toContain('Mis Objetivos');
    expect(compiled.textContent).toContain('Limitaciones y Allowlist');
    expect(compiled.textContent).toContain('Asistente IA');
    expect(compiled.textContent).toContain('Dolor / Emergencia');
    expect(compiled.textContent).not.toContain('HU-005');
  });

  it('adapta el menú lateral cuando el rol autenticado es ENTRENADOR o ADMIN', () => {
    const auth = TestBed.inject(AuthApiService);
    auth.currentUser.set({ sub: '2', role: 'ENTRENADOR' });

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Panel Entrenador');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Validación Clínica');

    auth.currentUser.set({ sub: '3', role: 'ADMIN' });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Panel Admin');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Vista Entrenador');
  });
});

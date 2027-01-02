import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { AuthApiService } from './core/services/auth-api.service';

describe('App', () => {
  const originalWidth = window.innerWidth;

  function setViewportWidth(width: number): void {
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: width,
    });
  }

  beforeEach(async () => {
    setViewportWidth(1280);
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), provideHttpClient()],
    }).compileComponents();
  });

  afterEach(() => {
    setViewportWidth(originalWidth);
  });

  it('debe crear el shell principal en desktop expandido con logo oficial y navegación completa de atleta', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const sidebar = compiled.querySelector('#sidebar');
    const logo = compiled.querySelector('img[alt="EvolvIA"]');

    expect(sidebar?.getAttribute('data-collapsed')).toBe('false');
    expect(compiled.querySelector('#sidebar-toggle')).toBeNull();
    expect(compiled.querySelector('#sidebar-toggle-mobile')).toBeNull();
    expect(logo).not.toBeNull();
    expect(compiled.textContent).toContain('Mi Perfil Físico y Salud');
    expect(compiled.textContent).toContain('Mis Objetivos');
    expect(compiled.textContent).toContain('Lesiones y cuidados');
    expect(compiled.textContent).not.toContain('Allowlist');
    expect(compiled.textContent).toContain('Asistente IA');
    expect(compiled.textContent).toContain('Dolor / Emergencia');
    expect(compiled.textContent).not.toContain('HU-005');
  });

  it('inicia colapsado por defecto en tablet (768px) y se despliega al pulsar el toggle', () => {
    setViewportWidth(768);
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(fixture.componentInstance.viewportMode()).toBe('tablet');
    expect(fixture.componentInstance.sidebarCollapsed()).toBe(true);
    expect(compiled.querySelector('#sidebar')?.getAttribute('data-collapsed')).toBe('true');
    expect(compiled.querySelector('#logo-collapsed')).not.toBeNull();
    expect(compiled.querySelector('#sidebar-toggle')).not.toBeNull();
    expect(compiled.querySelector('#sidebar-toggle-mobile')).toBeNull();
    expect(compiled.querySelector('#sidebar-backdrop')).toBeNull();

    fixture.componentInstance.toggleSidebar();
    fixture.detectChanges();
    expect(compiled.querySelector('#sidebar')?.getAttribute('data-collapsed')).toBe('false');
    expect(compiled.querySelector('#logo-expanded')).not.toBeNull();
    expect(compiled.querySelector('#sidebar-toggle')).not.toBeNull();
    expect(compiled.querySelector('#sidebar-toggle-mobile')).toBeNull();
  });

  it('en celular (390px) inicia colapsado y al expandirse mueve el botón de colapso al lado del logotipo', () => {
    setViewportWidth(390);
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(fixture.componentInstance.viewportMode()).toBe('mobile');
    expect(fixture.componentInstance.sidebarCollapsed()).toBe(true);
    expect(compiled.querySelector('#sidebar-toggle')).not.toBeNull();
    expect(compiled.querySelector('#sidebar-toggle-mobile')).toBeNull();
    expect(compiled.querySelector('#sidebar-backdrop')).toBeNull();

    fixture.componentInstance.toggleSidebar();
    fixture.detectChanges();
    expect(compiled.querySelector('#sidebar')?.getAttribute('data-collapsed')).toBe('false');
    expect(compiled.querySelector('#sidebar-toggle')).toBeNull();
    expect(compiled.querySelector('#sidebar-toggle-mobile')).not.toBeNull();
    expect(compiled.querySelector('#sidebar-backdrop')).not.toBeNull();

    (compiled.querySelector('#sidebar-toggle-mobile') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.componentInstance.sidebarCollapsed()).toBe(true);
    expect(compiled.querySelector('#sidebar-toggle')).not.toBeNull();
    expect(compiled.querySelector('#sidebar-toggle-mobile')).toBeNull();
    expect(compiled.querySelector('#sidebar-backdrop')).toBeNull();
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

  it('oculta el botón superior Reportar dolor cuando el usuario ya está en /emergencia', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('#topbar-emergency-btn')).not.toBeNull();

    fixture.componentInstance.isEmergencyRoute.set(true);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('#topbar-emergency-btn')).toBeNull();
  });
});

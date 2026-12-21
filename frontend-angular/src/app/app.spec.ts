import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), provideHttpClient()],
    }).compileComponents();
  });

  it('debe crear el shell principal de EVOLVIA con logo oficial y navegación', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const logo = compiled.querySelector('img[alt="EvolvIA"]');
    expect(logo).not.toBeNull();
    expect(compiled.textContent).toContain('Mi Perfil Físico y Salud');
    expect(compiled.textContent).toContain('Mis Objetivos');
    expect(compiled.textContent).not.toContain('HU-005');
  });
});

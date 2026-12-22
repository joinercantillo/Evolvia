import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { throwError } from 'rxjs';
import { AuthApiService } from '../../../core/services/auth-api.service';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  const authMock = { login: vi.fn() };

  beforeEach(async () => {
    authMock.login.mockReset();
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideRouter([]),
        { provide: AuthApiService, useValue: authMock },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: { get: () => null } } },
        },
      ],
    }).compileComponents();
  });

  it('no envía la petición cuando el formulario es inválido', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const component = fixture.componentInstance;

    component.submit();

    expect(authMock.login).not.toHaveBeenCalled();
  });

  it('muestra el mensaje genérico ante credenciales inválidas', () => {
    authMock.login.mockReturnValue(
      throwError(() => new Error('Credenciales inválidas')),
    );
    const fixture = TestBed.createComponent(LoginComponent);
    const component = fixture.componentInstance;
    component.form.setValue({
      email: 'usuario@example.com',
      password: 'password123',
    });

    component.submit();

    expect(component.errorMessage()).toBe('Correo o contraseña incorrectos');
  });
});

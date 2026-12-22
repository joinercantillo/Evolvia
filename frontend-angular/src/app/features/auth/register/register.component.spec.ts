import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthApiService } from '../../../core/services/auth-api.service';
import { RegisterComponent } from './register.component';

describe('RegisterComponent', () => {
  const authMock = { register: vi.fn() };

  beforeEach(async () => {
    authMock.register.mockReset();
    authMock.register.mockReturnValue(of({ id: 'user-1' }));
    await TestBed.configureTestingModule({
      imports: [RegisterComponent],
      providers: [
        provideRouter([]),
        { provide: AuthApiService, useValue: authMock },
      ],
    }).compileComponents();
  });

  it('valida que confirmPassword coincida con password', () => {
    const fixture = TestBed.createComponent(RegisterComponent);
    const component = fixture.componentInstance;
    component.form.setValue({
      name: 'Atleta Uno',
      email: 'atleta@example.com',
      password: 'password123',
      confirmPassword: 'different123',
      birthDate: '',
      role: 'ATLETA',
    });

    expect(component.form.hasError('passwordMismatch')).toBe(true);
  });

  it('envía register sin confirmPassword en el payload', () => {
    const fixture = TestBed.createComponent(RegisterComponent);
    const component = fixture.componentInstance;
    component.form.setValue({
      name: 'Atleta Uno',
      email: 'atleta@example.com',
      password: 'password123',
      confirmPassword: 'password123',
      birthDate: '',
      role: 'ATLETA',
    });

    component.submit();

    expect(authMock.register).toHaveBeenCalledWith({
      name: 'Atleta Uno',
      email: 'atleta@example.com',
      password: 'password123',
      role: 'ATLETA',
    });
  });
});

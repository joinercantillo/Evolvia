import { HttpService } from '@nestjs/axios';
import { BadGatewayException, HttpException, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { isAxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';
import { LoginDto, RegisterDto } from './auth.dto';

interface Session {
  userId: string;
  role: string;
  refreshToken: string;
}

const MESSAGES: Record<number, string> = {
  400: 'Datos inválidos',
  401: 'Credenciales inválidas',
  409: 'No fue posible completar el registro',
};

@Injectable()
export class AuthService {
  constructor(
    private readonly http: HttpService,
    private readonly jwt: JwtService,
  ) {}

  register(dto: RegisterDto) {
    return this.core<{ id: string }>('register', dto);
  }

  async login(dto: LoginDto) {
    return this.tokens(await this.core<Session>('login', dto));
  }

  async refresh(refreshToken: string) {
    return this.tokens(await this.core<Session>('refresh', { refreshToken }));
  }

  async logout(userId: string, refreshToken: string) {
    await this.core('logout', { userId, refreshToken });
  }

  private async tokens({ userId, role, refreshToken }: Session) {
    const accessToken = await this.jwt.signAsync({ sub: userId, role });
    return { accessToken, tokenType: 'Bearer', expiresIn: 900, refreshToken };
  }

  // Sin reintentos: son POST no idempotentes.
  private async core<T = void>(action: string, body: object): Promise<T> {
    try {
      const res = await firstValueFrom(this.http.post<T>(`/internal/auth/${action}`, body));
      return res.data;
    } catch (error) {
      const status = isAxiosError(error) ? (error.response?.status ?? 0) : 0;
      if (MESSAGES[status]) throw new HttpException(MESSAGES[status], status);
      throw new BadGatewayException('Servicio de identidad no disponible');
    }
  }
}

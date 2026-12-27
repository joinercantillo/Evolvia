export type AuthRole = 'ATLETA' | 'ENTRENADOR';
export type UserRole = 'ATLETA' | 'ENTRENADOR' | 'ADMIN';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  birthDate?: string;
  role?: AuthRole;
}

export interface RefreshRequest {
  refreshToken: string;
}

export interface LogoutRequest {
  refreshToken: string;
  userId?: string;
}

export interface RegisterResponse {
  id: string;
}

export interface TokensResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  refreshToken: string;
}

export interface AuthenticatedUser {
  sub: string;
  role: string;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  expiresAt: number;
  user: AuthenticatedUser;
}

export interface AuthErrorResponse {
  statusCode: number;
  message: string;
  path: string;
  correlationId: string;
  timestamp: string;
}

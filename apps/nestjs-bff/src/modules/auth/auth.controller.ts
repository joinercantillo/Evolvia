import { Body, Controller, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import {
  ErrorResponseDto,
  LoginDto,
  LogoutDto,
  RefreshDto,
  RegisterDto,
  RegisterResponseDto,
  TokensResponseDto,
} from './auth.dto';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';

const STRICT = { default: { limit: 5, ttl: 60_000 } };

@ApiTags('auth')
@UseGuards(ThrottlerGuard)
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Throttle(STRICT)
  @Post('register')
  @ApiOperation({ summary: 'Registrar usuario' })
  @ApiResponse({ status: 201, description: 'Usuario registrado', type: RegisterResponseDto })
  @ApiResponse({ status: 400, description: 'Datos inválidos', type: ErrorResponseDto })
  @ApiResponse({ status: 409, description: 'No fue posible completar el registro', type: ErrorResponseDto })
  @ApiResponse({ status: 429, description: 'Demasiadas solicitudes', type: ErrorResponseDto })
  @ApiResponse({ status: 502, description: 'Servicio de identidad no disponible', type: ErrorResponseDto })
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Throttle(STRICT)
  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Iniciar sesión' })
  @ApiResponse({ status: 200, description: 'Sesión creada', type: TokensResponseDto })
  @ApiResponse({ status: 400, description: 'Datos inválidos', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Credenciales inválidas', type: ErrorResponseDto })
  @ApiResponse({ status: 429, description: 'Demasiadas solicitudes', type: ErrorResponseDto })
  @ApiResponse({ status: 502, description: 'Servicio de identidad no disponible', type: ErrorResponseDto })
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Throttle(STRICT)
  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ summary: 'Renovar tokens' })
  @ApiResponse({ status: 200, description: 'Tokens renovados', type: TokensResponseDto })
  @ApiResponse({ status: 400, description: 'Datos inválidos', type: ErrorResponseDto })
  @ApiResponse({ status: 401, description: 'Credenciales inválidas', type: ErrorResponseDto })
  @ApiResponse({ status: 429, description: 'Demasiadas solicitudes', type: ErrorResponseDto })
  @ApiResponse({ status: 502, description: 'Servicio de identidad no disponible', type: ErrorResponseDto })
  refresh(@Body() dto: RefreshDto) {
    return this.auth.refresh(dto.refreshToken);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('logout')
  @HttpCode(204)
  @ApiOperation({ summary: 'Cerrar sesión' })
  @ApiResponse({ status: 204, description: 'Sesión cerrada' })
  @ApiResponse({ status: 401, description: 'Token requerido o inválido', type: ErrorResponseDto })
  @ApiResponse({ status: 502, description: 'Servicio de identidad no disponible', type: ErrorResponseDto })
  logout(@Req() req: { user: { sub: string } }, @Body() dto: LogoutDto) {
    return this.auth.logout(req.user.sub, dto.refreshToken);
  }
}

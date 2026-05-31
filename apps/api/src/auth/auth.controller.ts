import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Get,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  loginSchema,
  registerSchema,
  setPasswordSchema,
  type AuthResponse,
  type LoginInput,
  type RegisterInput,
  type SetPasswordInput,
  type UserResponse,
} from '@satija/types';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { parseTtl } from '@satija/auth';

import { APP_CONFIG } from '../config/config.module';
import type { AppEnv } from '../config/env';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AuthService } from './auth.service';
import type { JwtPayload } from '@satija/auth';

const REFRESH_COOKIE_NAME = 'satija_refresh';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(APP_CONFIG) private readonly env: AppEnv,
  ) {}

  // -------------------------------------------------------------------------
  //  Public endpoints
  // -------------------------------------------------------------------------

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Register a new customer account' })
  async register(
    @Body(new ZodValidationPipe(registerSchema)) input: RegisterInput,
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<AuthResponse> {
    const result = await this.auth.register(input, this.requestMeta(req));
    this.setRefreshCookie(reply, result.refreshToken);
    return result;
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Email + password login' })
  async login(
    @Body(new ZodValidationPipe(loginSchema)) input: LoginInput,
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<AuthResponse> {
    const result = await this.auth.login(input, this.requestMeta(req));
    this.setRefreshCookie(reply, result.refreshToken);
    return result;
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate refresh + access tokens' })
  async refresh(
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
    @Body() body: { refreshToken?: string } = {},
  ): Promise<AuthResponse> {
    const fromCookie = (req.cookies as Record<string, string> | undefined)?.[REFRESH_COOKIE_NAME];
    const rawToken = body.refreshToken ?? fromCookie;
    if (!rawToken) throw new UnauthorizedException('Missing refresh token');

    const result = await this.auth.refresh(rawToken, this.requestMeta(req));
    this.setRefreshCookie(reply, result.refreshToken);
    return result;
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke this session' })
  async logout(
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<void> {
    const token = (req.cookies as Record<string, string> | undefined)?.[REFRESH_COOKIE_NAME];
    await this.auth.logout(token);
    this.clearRefreshCookie(reply);
  }

  // -------------------------------------------------------------------------
  //  Authenticated endpoints
  // -------------------------------------------------------------------------

  @ApiBearerAuth('access-token')
  @Get('me')
  @ApiOperation({ summary: 'Return the current authenticated user' })
  async me(@CurrentUser() user: JwtPayload): Promise<UserResponse> {
    return this.auth.getCurrentUser(user.sub);
  }

  @ApiBearerAuth('access-token')
  @Post('logout-all')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke every active session for the current user' })
  async logoutAll(
    @CurrentUser() user: JwtPayload,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<void> {
    await this.auth.logoutAll(user.sub);
    this.clearRefreshCookie(reply);
  }

  @ApiBearerAuth('access-token')
  @Post('set-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Set or change the current user password' })
  async setPassword(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(setPasswordSchema)) input: SetPasswordInput,
    @Req() req: FastifyRequest,
  ): Promise<void> {
    await this.auth.setPassword(user.sub, input, this.requestMeta(req));
  }

  // -------------------------------------------------------------------------
  //  Helpers
  // -------------------------------------------------------------------------

  private setRefreshCookie(reply: FastifyReply, token: string): void {
    reply.setCookie(REFRESH_COOKIE_NAME, token, {
      httpOnly: true,
      secure: this.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/api/v1/auth',
      maxAge: Math.floor(parseTtl(this.env.JWT_REFRESH_TTL) / 1000),
      signed: true,
    });
  }

  private clearRefreshCookie(reply: FastifyReply): void {
    reply.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
  }

  private requestMeta(req: FastifyRequest) {
    const ua = req.headers['user-agent'];
    return {
      ipAddress: req.ip ?? null,
      userAgent: typeof ua === 'string' ? ua : null,
    };
  }
}

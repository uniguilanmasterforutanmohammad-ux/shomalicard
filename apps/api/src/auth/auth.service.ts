import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { toPublicUser, type PublicUser } from '../users/user.mapper';
import { OtpService } from './otp.service';
import { TokenService } from './token.service';
import type { AuthResult, OtpChallenge, OtpVia, RequestMeta } from './types/auth.types';

@Injectable()
export class AuthService {
  constructor(
    private readonly otp: OtpService,
    private readonly tokens: TokenService,
    private readonly prisma: PrismaService,
  ) {}

  requestOtp(identifier: string, meta: RequestMeta, via: OtpVia = 'auto'): Promise<OtpChallenge> {
    return this.otp.request(identifier, meta, via);
  }

  async verifyOtp(challengeId: string, code: string, meta: RequestMeta): Promise<AuthResult> {
    const user = await this.otp.verify(challengeId, code);
    const tokens = await this.tokens.issue(user, meta);

    return { user: toPublicUser(user), tokens };
  }

  async refresh(rawToken: string, meta: RequestMeta): Promise<AuthResult> {
    const { userId, ...tokens } = await this.tokens.rotate(rawToken, meta);
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });

    return { user: toPublicUser(user), tokens };
  }

  async logout(rawToken: string | undefined): Promise<void> {
    if (rawToken) await this.tokens.revoke(rawToken);
  }

  async me(userId: string): Promise<PublicUser> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    return toPublicUser(user);
  }
}

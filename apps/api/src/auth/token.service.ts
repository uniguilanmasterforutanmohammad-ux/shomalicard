import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { UserRole } from '@prisma/client';
import { randomToken, sha256 } from '../common/utils/crypto.util';
import { PrismaService } from '../prisma/prisma.service';
import type { IssuedTokens, RequestMeta } from './types/auth.types';

interface TokenSubject {
  id: string;
  role: UserRole;
}

@Injectable()
export class TokenService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async issue(subject: TokenSubject, meta: RequestMeta): Promise<IssuedTokens> {
    const refreshTtlDays = this.config.getOrThrow<number>('REFRESH_TTL_DAYS');
    const accessTtlSeconds = this.config.getOrThrow<number>('JWT_ACCESS_TTL_SECONDS');

    const refreshToken = randomToken(48);
    const refreshExpiresAt = new Date(Date.now() + refreshTtlDays * 86_400_000);

    const session = await this.prisma.refreshSession.create({
      data: {
        userId: subject.id,
        tokenHash: sha256(refreshToken),
        expiresAt: refreshExpiresAt,
        ip: meta.ip,
        userAgent: meta.userAgent?.slice(0, 300),
      },
    });

    const accessToken = await this.jwt.signAsync(
      { sub: subject.id, role: subject.role, sid: session.id },
      { expiresIn: accessTtlSeconds },
    );

    return {
      accessToken,
      expiresIn: accessTtlSeconds,
      refreshToken,
      refreshExpiresAt,
      sessionId: session.id,
    };
  }

  async rotate(rawToken: string, meta: RequestMeta): Promise<IssuedTokens & { userId: string }> {
    const session = await this.prisma.refreshSession.findUnique({
      where: { tokenHash: sha256(rawToken) },
      include: { user: true },
    });

    if (!session) {
      throw new UnauthorizedException({
        code: 'REFRESH_INVALID',
        message: 'نشست منقضی شده است. لطفاً دوباره وارد شوید.',
      });
    }

    if (session.revokedAt) {
      await this.prisma.refreshSession.updateMany({
        where: { userId: session.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException({
        code: 'REFRESH_REUSED',
        message: 'این نشست دیگر معتبر نیست. لطفاً دوباره وارد شوید.',
      });
    }

    if (session.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException({
        code: 'REFRESH_EXPIRED',
        message: 'نشست منقضی شده است. لطفاً دوباره وارد شوید.',
      });
    }

    if (!session.user.isActive) {
      throw new ForbiddenException({
        code: 'ACCOUNT_DISABLED',
        message: 'این حساب غیرفعال شده است.',
      });
    }

    const revoked = await this.prisma.refreshSession.updateMany({
      where: { id: session.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (revoked.count !== 1) {
      throw new UnauthorizedException({
        code: 'REFRESH_REUSED',
        message: 'این نشست دیگر معتبر نیست. لطفاً دوباره وارد شوید.',
      });
    }

    const issued = await this.issue({ id: session.user.id, role: session.user.role }, meta);
    return { ...issued, userId: session.user.id };
  }

  async revoke(rawToken: string): Promise<void> {
    await this.prisma.refreshSession.updateMany({
      where: { tokenHash: sha256(rawToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeSession(sessionId: string): Promise<void> {
    await this.prisma.refreshSession.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}

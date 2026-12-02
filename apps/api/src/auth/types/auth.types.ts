import type { OtpChannel } from '@prisma/client';
import type { PublicUser } from '../../users/user.mapper';

export interface RequestMeta {
  ip?: string;
  userAgent?: string;
}

export interface IssuedTokens {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  refreshExpiresAt: Date;
  sessionId: string;
}

export interface OtpChallenge {
  challengeId: string;
  channel: OtpChannel;
  expiresInSeconds: number;
  resendAfterSeconds: number;
}

export interface AuthResponse {
  user: PublicUser;
  accessToken: string;
  expiresIn: number;
}

export interface AuthResult {
  user: PublicUser;
  tokens: IssuedTokens;
}

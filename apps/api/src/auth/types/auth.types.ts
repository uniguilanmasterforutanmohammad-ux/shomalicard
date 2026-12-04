import type { OtpChannel } from '@prisma/client';
import type { PublicUser } from '../../users/user.mapper';

export interface RequestMeta {
  ip?: string;
  userAgent?: string;
}

/** How the user asked to receive the code. */
export type OtpVia = 'auto' | 'bale' | 'sms';

/** The channel that actually delivered the code. */
export type OtpDelivery = 'BALE' | 'SMS' | 'EMAIL';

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
  delivery: OtpDelivery;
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

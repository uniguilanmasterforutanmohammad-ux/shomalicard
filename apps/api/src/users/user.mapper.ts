import type { User } from '@prisma/client';

export interface PublicUser {
  id: string;
  phone: string | null;
  email: string | null;
  displayName: string | null;
  role: User['role'];
  phoneVerified: boolean;
  emailVerified: boolean;
  createdAt: Date;
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    phone: user.phone,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    phoneVerified: Boolean(user.phoneVerifiedAt),
    emailVerified: Boolean(user.emailVerifiedAt),
    createdAt: user.createdAt,
  };
}

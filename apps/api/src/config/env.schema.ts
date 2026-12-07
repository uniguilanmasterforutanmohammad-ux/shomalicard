import { z } from 'zod';

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value === '' ? undefined : value));

const optionalPositiveInt = z.preprocess(
  (value) => (value === '' || value === null || value === undefined ? undefined : value),
  z.coerce.number().int().positive().optional(),
);

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3001),

    DATABASE_URL: z.string().min(1),
    REDIS_URL: z.string().min(1).default('redis://localhost:6379'),

    JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters long'),
    JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
    REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(30),

    OTP_TTL_SECONDS: z.coerce.number().int().positive().default(300),
    OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
    OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().positive().default(60),
    OTP_MAX_PER_HOUR: z.coerce.number().int().positive().default(5),
    OTP_MAX_PER_IP_PER_HOUR: z.coerce.number().int().positive().default(20),
    OTP_PEPPER: optionalString,

    // A verification request stuck in PROCESSING longer than this (e.g. the API
    // restarted mid-inquiry) is failed automatically so the user can retry.
    VERIFICATION_PROCESSING_TIMEOUT_SECONDS: z.coerce.number().int().positive().default(180),

    WEB_ORIGIN: z.string().default('http://localhost:3000'),
    COOKIE_DOMAIN: optionalString,
    COOKIE_SECURE: z.enum(['true', 'false']).default('false'),

    // Swagger UI at /docs. Disabled by default in production so the API surface
    // is not publicly enumerable.
    SWAGGER_ENABLED: z.enum(['true', 'false']).optional(),

    // Melipayamak console OTP service: generates and returns the code itself.
    MELIPAYAMAK_OTP_TOKEN: optionalString,
    // Legacy shared/pattern API: sends a caller-supplied code.
    MELIPAYAMAK_SHARED_TOKEN: optionalString,
    MELIPAYAMAK_OTP_BODY_ID: optionalPositiveInt,

    // Bale Safir messenger: send OTP via Bale first, falling back to SMS.
    BALE_API_SHOMALICARDBOT: optionalString,
    BOT_ID: optionalPositiveInt,

    CHABOKAN_SMTP_HOST: optionalString,
    CHABOKAN_SMTP_PORT: optionalPositiveInt,
    CHABOKAN_SMTP_USER: optionalString,
    CHABOKAN_SMTP_PASS: optionalString,
    MAIL_HOST: optionalString,
    MAIL_PORT: optionalPositiveInt,
    MAIL_SECURE: optionalString,
    MAIL_USER: optionalString,
    MAIL_PASSWORD: optionalString,
    MAIL_FROM: z.string().default('Shomalicard <no-reply@shomalicard.ir>'),

    S3_ENDPOINT: optionalString,
    S3_PUBLIC_ENDPOINT: optionalString,
    S3_REGION: z.string().default('us-east-1'),
    S3_BUCKET: optionalString,
    S3_ACCESS_KEY: optionalString,
    S3_SECRET_KEY: optionalString,
    S3_PUBLIC_URL: optionalString,

    PAYPING_TOKEN: optionalString,
    PAYPING_BASE_URL: z.string().url().default('https://api.payping.ir'),
    PAYPING_CALLBACK_URL: optionalString,
    PAYPING_OAUTH_CLIENT_ID: optionalString,
    PAYPING_OAUTH_CLIENT_SECRET: optionalString,
    PAYPING_OAUTH_REDIRECT_URI: optionalString,

    // `fake` runs the whole checkout/fulfillment flow against a local mock
    // gateway without touching PayPing. Defaults to `fake` outside production
    // and to `payping` in production.
    PAYMENT_PROVIDER: z.enum(['payping', 'fake']).optional(),

    // Persistent audit trail for every HTTP action. `AUDIT_LOG_DIR` additionally
    // mirrors entries as JSONL files (one file per day) when set.
    AUDIT_LOG_ENABLED: z.enum(['true', 'false']).default('true'),
    AUDIT_LOG_DIR: optionalString,

    // Full-site backups performed from the admin panel.
    BACKUP_DIR: optionalString,
    BACKUP_DRIVE_DIR: optionalString,
    BACKUP_DRIVE_ENABLED: z.enum(['true', 'false']).default('false'),
    BACKUP_KEEP: optionalPositiveInt,
    BACKUP_DRIVE_KEEP: optionalPositiveInt,
    BACKUP_TIMEZONE: optionalString,
    BACKUP_AUTO_ENABLED: z.enum(['true', 'false']).default('false'),
    BACKUP_AUTO_HOUR: z.preprocess(
      (value) => (value === '' || value === null || value === undefined ? undefined : value),
      z.coerce.number().int().min(0).max(23).optional(),
    ),
  })
  .superRefine((value, ctx) => {
    if (value.NODE_ENV !== 'production') return;

    if (value.COOKIE_SECURE !== 'true') {
      ctx.addIssue({
        code: 'custom',
        path: ['COOKIE_SECURE'],
        message: 'COOKIE_SECURE must be "true" in production',
      });
    }

    if (!value.OTP_PEPPER) {
      ctx.addIssue({
        code: 'custom',
        path: ['OTP_PEPPER'],
        message: 'OTP_PEPPER is required in production',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Record<string, unknown> {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration -> ${details}`);
  }
  return result.data;
}

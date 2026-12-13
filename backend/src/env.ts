import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

const booleanEnv = (defaultValue: boolean) =>
  z
    .enum(['true', 'false'])
    .default(defaultValue ? 'true' : 'false')
    .transform((value) => value === 'true');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  HOST: z.string().default('0.0.0.0'),
  PUBLIC_URL: z.string().default('http://localhost:4000'),
  CORS_ORIGIN: z.string().default('*'),

  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL est requis. Copie backend/.env.example vers backend/.env.'),

  JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET doit faire au moins 16 caractères.'),
  JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET doit faire au moins 16 caractères.'),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),

  AUTO_VERIFY_EMAIL: booleanEnv(true),
  SOS_TTL_MINUTES: z.coerce.number().int().positive().default(45),
  MAX_ALERTS_PER_HOUR: z.coerce.number().int().nonnegative().default(6),

  UPLOAD_DIR: z.string().default('uploads'),
  EXPO_PUSH_ENABLED: booleanEnv(false),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => ` • ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  // eslint-disable-next-line no-console
  console.error(`\nConfiguration invalide :\n${details}\n`);
  process.exit(1);
}

const raw = parsed.data;

export const env = {
  ...raw,
  isProduction: raw.NODE_ENV === 'production',
  isDevelopment: raw.NODE_ENV === 'development',
  corsOrigins: raw.CORS_ORIGIN === '*' ? true : raw.CORS_ORIGIN.split(',').map((s) => s.trim()),
  uploadDirAbs: path.resolve(__dirname, '..', raw.UPLOAD_DIR),
};

export type Env = typeof env;

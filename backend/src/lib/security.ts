import { createHash, randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { Role } from '@skillswap/shared';
import { env } from '../env';
import { unauthorized } from './errors';

const PASSWORD_ROUNDS = 12;

export interface AccessPayload {
  id: string;
  role: Role;
}

interface AccessTokenClaims extends jwt.JwtPayload {
  role: Role;
  typ: 'access';
}

interface RefreshTokenClaims extends jwt.JwtPayload {
  typ: 'refresh';
  jti: string;
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, PASSWORD_ROUNDS);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function randomToken(): string {
  return randomBytes(32).toString('hex');
}

function durationToSeconds(value: string): number {
  const match = /^(\d+)\s*(s|m|h|d)?$/i.exec(value.trim());
  if (!match) return 15 * 60;
  const amount = Number(match[1]);
  const unit = (match[2] ?? 's').toLowerCase();
  const multiplier = unit === 'd' ? 86400 : unit === 'h' ? 3600 : unit === 'm' ? 60 : 1;
  return amount * multiplier;
}

export const accessTokenTtlSeconds = durationToSeconds(env.ACCESS_TOKEN_TTL);

export function signAccessToken(user: { id: string; role: Role }): string {
  return jwt.sign({ role: user.role, typ: 'access' }, env.JWT_ACCESS_SECRET, {
    subject: user.id,
    expiresIn: accessTokenTtlSeconds,
  });
}

export function signRefreshToken(userId: string): { token: string; tokenHash: string; expiresAt: Date } {
  const jti = randomUUID();
  const token = jwt.sign({ typ: 'refresh', jti }, env.JWT_REFRESH_SECRET, {
    subject: userId,
    expiresIn: env.REFRESH_TOKEN_TTL_DAYS * 86400,
  });
  return {
    token,
    tokenHash: sha256(token),
    expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 86400 * 1000),
  };
}

export function verifyAccessToken(token: string): AccessPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenClaims;
    if (decoded.typ !== 'access' || !decoded.sub) {
      throw new Error('invalid token type');
    }
    return { id: decoded.sub, role: decoded.role };
  } catch {
    throw unauthorized('Session expirée ou invalide. Reconnecte-toi.', 'TOKEN_INVALID');
  }
}

export function verifyRefreshToken(token: string): { userId: string } {
  try {
    const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET) as RefreshTokenClaims;
    if (decoded.typ !== 'refresh' || !decoded.sub) {
      throw new Error('invalid token type');
    }
    return { userId: decoded.sub };
  } catch {
    throw unauthorized('Session expirée. Reconnecte-toi.', 'REFRESH_TOKEN_INVALID');
  }
}

import type { Role } from '@skillswap/shared';
import { prisma } from '../db';
import { signAccessToken, signRefreshToken } from './security';

export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
}

export async function issueAuthTokens(
  userId: string,
  role: Role,
  userAgent?: string,
): Promise<IssuedTokens> {
  const accessToken = signAccessToken({ id: userId, role });
  const refresh = signRefreshToken(userId);

  await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash: refresh.tokenHash,
      expiresAt: refresh.expiresAt,
      userAgent: userAgent?.slice(0, 255) ?? null,
    },
  });

  return { accessToken, refreshToken: refresh.token };
}

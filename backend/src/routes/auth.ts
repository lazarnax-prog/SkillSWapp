import type { FastifyPluginAsync } from 'fastify';
import {
  forgotPasswordSchema,
  loginSchema,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '@skillswap/shared';
import { prisma } from '../db';
import { env } from '../env';
import { conflict, forbidden, unauthorized } from '../lib/errors';
import { notifyUser } from '../lib/notifications';
import {
  hashPassword,
  randomToken,
  sha256,
  verifyPassword,
  verifyRefreshToken,
} from '../lib/security';
import { serializeUser, userFullSelect } from '../lib/serialize';
import { issueAuthTokens } from '../lib/tokens';
import { parseInput } from '../lib/validate';

const verificationTtlMinutes = 60 * 24;
const resetTtlMinutes = 60;

async function createAuthToken(
  userId: string,
  type: 'EMAIL_VERIFY' | 'PASSWORD_RESET',
  ttlMinutes: number,
): Promise<string> {
  const token = randomToken();
  await prisma.authToken.create({
    data: {
      userId,
      type,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + ttlMinutes * 60 * 1000),
    },
  });
  return token;
}

const authRoutes: FastifyPluginAsync = async (app) => {
  /* ── Inscription ─────────────────────────────────────────── */
  app.post('/auth/register', async (request, reply) => {
    const input = parseInput(registerSchema, request.body);
    const email = input.email.toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) {
      throw conflict('Un compte existe déjà avec cet e-mail.', 'EMAIL_TAKEN');
    }

    const passwordHash = await hashPassword(input.password);
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        username: input.username,
        studyLevel: input.studyLevel || null,
        studyField: input.studyField || null,
        emailVerified: env.AUTO_VERIFY_EMAIL,
      },
      select: userFullSelect,
    });

    let verificationToken: string | null = null;
    if (!env.AUTO_VERIFY_EMAIL) {
      verificationToken = await createAuthToken(user.id, 'EMAIL_VERIFY', verificationTtlMinutes);
      // eslint-disable-next-line no-console
      console.info(
        `[auth] Vérification e-mail pour ${email} : ${env.PUBLIC_URL}/auth/verify-email?token=${verificationToken}`,
      );
    }

    const tokens = await issueAuthTokens(user.id, user.role, request.headers['user-agent']);

    await notifyUser({
      userId: user.id,
      type: 'WELCOME',
      title: 'Bienvenue sur SkillSwap',
      body: 'Choisis tes compétences pour recevoir des SOS ciblés.',
      data: { onboarding: true },
      push: false,
    });

    return reply.status(201).send({
      user: serializeUser(user),
      ...tokens,
      verificationRequired: !env.AUTO_VERIFY_EMAIL,
      ...(env.isDevelopment && verificationToken ? { devVerificationToken: verificationToken } : {}),
    });
  });

  /* ── Connexion ───────────────────────────────────────────── */
  app.post('/auth/login', async (request) => {
    const input = parseInput(loginSchema, request.body);
    const email = input.email.toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email },
      select: { ...userFullSelect, passwordHash: true, isSuspended: true },
    });

    if (!user) {
      throw unauthorized('E-mail ou mot de passe incorrect.', 'INVALID_CREDENTIALS');
    }
    if (user.isSuspended) {
      throw forbidden('Ce compte est suspendu. Contacte un modérateur.', 'ACCOUNT_SUSPENDED');
    }

    const valid = await verifyPassword(input.password, user.passwordHash);
    if (!valid) {
      throw unauthorized('E-mail ou mot de passe incorrect.', 'INVALID_CREDENTIALS');
    }

    const { passwordHash: _passwordHash, isSuspended: _suspended, ...safeUser } = user;
    const tokens = await issueAuthTokens(user.id, user.role, request.headers['user-agent']);

    return {
      user: serializeUser(safeUser),
      ...tokens,
    };
  });

  /* ── Rafraîchissement ────────────────────────────────────── */
  app.post('/auth/refresh', async (request) => {
    const { refreshToken } = parseInput(refreshSchema, request.body);
    const { userId } = verifyRefreshToken(refreshToken);
    const tokenHash = sha256(refreshToken);

    const record = await prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (!record || record.userId !== userId) {
      throw unauthorized('Session invalide. Reconnecte-toi.', 'REFRESH_TOKEN_INVALID');
    }
    if (record.revokedAt) {
      // Réutilisation d'un jeton révoqué : on coupe toutes les sessions.
      await prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw unauthorized('Session révoquée. Reconnecte-toi.', 'REFRESH_TOKEN_REVOKED');
    }
    if (record.expiresAt.getTime() < Date.now()) {
      throw unauthorized('Session expirée. Reconnecte-toi.', 'REFRESH_TOKEN_EXPIRED');
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { ...userFullSelect, isSuspended: true },
    });
    if (!user) throw unauthorized('Compte introuvable.', 'USER_NOT_FOUND');
    if (user.isSuspended) {
      throw forbidden('Ce compte est suspendu. Contacte un modérateur.', 'ACCOUNT_SUSPENDED');
    }

    await prisma.refreshToken.update({
      where: { id: record.id },
      data: { revokedAt: new Date() },
    });

    const tokens = await issueAuthTokens(user.id, user.role, request.headers['user-agent']);
    const { isSuspended: _suspended, ...safeUser } = user;

    return { user: serializeUser(safeUser), ...tokens };
  });

  /* ── Déconnexion ─────────────────────────────────────────── */
  app.post('/auth/logout', async (request, reply) => {
    const body = request.body as { refreshToken?: string } | undefined;
    if (body?.refreshToken) {
      await prisma.refreshToken.updateMany({
        where: { tokenHash: sha256(body.refreshToken), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return reply.status(204).send();
  });

  /* ── Vérification e-mail ─────────────────────────────────── */
  app.post('/auth/verify-email', async (request) => {
    const { token } = parseInput(verifyEmailSchema, request.body);
    const record = await prisma.authToken.findUnique({
      where: { tokenHash: sha256(token) },
      include: { user: { select: userFullSelect } },
    });

    if (
      !record ||
      record.type !== 'EMAIL_VERIFY' ||
      record.usedAt ||
      record.expiresAt.getTime() < Date.now()
    ) {
      throw unauthorized('Lien de vérification invalide ou expiré.', 'INVALID_VERIFICATION_TOKEN');
    }

    await prisma.$transaction([
      prisma.authToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
      prisma.user.update({ where: { id: record.userId }, data: { emailVerified: true } }),
    ]);

    return { message: 'E-mail vérifié. Merci !' };
  });

  app.get('/auth/verify-email', async (request, reply) => {
    const { token } = request.query as { token?: string };
    if (!token) {
      return reply.status(400).send({ error: { code: 'TOKEN_MISSING', message: 'Jeton manquant.' } });
    }
    try {
      const { token: _token } = parseInput(verifyEmailSchema, { token });
      const record = await prisma.authToken.findUnique({ where: { tokenHash: sha256(_token) } });
      if (
        !record ||
        record.type !== 'EMAIL_VERIFY' ||
        record.usedAt ||
        record.expiresAt.getTime() < Date.now()
      ) {
        throw unauthorized('Lien invalide ou expiré.', 'INVALID_VERIFICATION_TOKEN');
      }
      await prisma.$transaction([
        prisma.authToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
        prisma.user.update({ where: { id: record.userId }, data: { emailVerified: true } }),
      ]);
      return reply
        .type('text/html; charset=utf-8')
        .send('<h1>E-mail vérifié ✓</h1><p>Tu peux retourner dans l’application SkillSwap.</p>');
    } catch {
      return reply
        .status(400)
        .type('text/html; charset=utf-8')
        .send('<h1>Lien invalide ou expiré</h1><p>Demande un nouvel e-mail depuis l’application.</p>');
    }
  });

  app.post('/auth/resend-verification', { preHandler: [app.authenticate] }, async (request) => {
    const user = await prisma.user.findUnique({
      where: { id: request.user.id },
      select: { id: true, email: true, emailVerified: true },
    });
    if (!user) throw unauthorized('Compte introuvable.', 'USER_NOT_FOUND');
    if (user.emailVerified) return { message: 'Ton e-mail est déjà vérifié.' };

    const token = await createAuthToken(user.id, 'EMAIL_VERIFY', verificationTtlMinutes);
    // eslint-disable-next-line no-console
    console.info(
      `[auth] Nouveau lien de vérification pour ${user.email} : ${env.PUBLIC_URL}/auth/verify-email?token=${token}`,
    );

    return {
      message: 'Un nouvel e-mail de vérification a été préparé.',
      ...(env.isDevelopment ? { devVerificationToken: token } : {}),
    };
  });

  /* ── Mot de passe oublié ─────────────────────────────────── */
  app.post('/auth/forgot-password', async (request) => {
    const { email } = parseInput(forgotPasswordSchema, request.body);
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      select: { id: true, email: true },
    });

    if (user) {
      const token = await createAuthToken(user.id, 'PASSWORD_RESET', resetTtlMinutes);
      // eslint-disable-next-line no-console
      console.info(
        `[auth] Réinitialisation pour ${user.email} : ${env.PUBLIC_URL}/auth/reset-password?token=${token}`,
      );
      return {
        message: 'Si un compte existe, un lien de réinitialisation a été préparé.',
        ...(env.isDevelopment ? { devResetToken: token } : {}),
      };
    }

    return { message: 'Si un compte existe, un lien de réinitialisation a été préparé.' };
  });

  app.post('/auth/reset-password', async (request) => {
    const { token, password } = parseInput(resetPasswordSchema, request.body);
    const record = await prisma.authToken.findUnique({ where: { tokenHash: sha256(token) } });

    if (
      !record ||
      record.type !== 'PASSWORD_RESET' ||
      record.usedAt ||
      record.expiresAt.getTime() < Date.now()
    ) {
      throw unauthorized('Lien de réinitialisation invalide ou expiré.', 'INVALID_RESET_TOKEN');
    }

    const passwordHash = await hashPassword(password);
    await prisma.$transaction([
      prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
      prisma.authToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
      prisma.refreshToken.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    return { message: 'Mot de passe mis à jour. Tu peux te connecter.' };
  });
};

export default authRoutes;

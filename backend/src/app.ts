import { mkdir } from 'node:fs/promises';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { env } from './env';
import { AppError } from './lib/errors';
import { onlineCount } from './realtime';
import authPlugin from './plugins/auth';
import authRoutes from './routes/auth';
import usersRoutes from './routes/users';
import skillsRoutes from './routes/skills';
import sosRoutes from './routes/sos';
import sessionsRoutes from './routes/sessions';
import reportsRoutes from './routes/reports';
import notificationsRoutes from './routes/notifications';
import uploadsRoutes from './routes/uploads';
import adminRoutes from './routes/admin';

export async function buildApp() {
  const app = Fastify({
    logger: {
      level: env.isProduction ? 'info' : 'debug',
    },
    bodyLimit: 2 * 1024 * 1024,
    trustProxy: true,
  });

  await app.register(cors, {
    origin: env.corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  });

  await mkdir(env.uploadDirAbs, { recursive: true });

  await app.register(multipart, {
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  });

  await app.register(fastifyStatic, {
    root: env.uploadDirAbs,
    prefix: '/uploads/',
    decorateReply: false,
  });

  await app.register(authPlugin);

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        error: {
          code: error.code,
          message: error.message,
          ...(error.issues ? { issues: error.issues } : {}),
        },
      });
    }

    if (error instanceof ZodError) {
      return reply.status(400).send({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Certains champs sont invalides.',
          issues: error.issues.map((issue) => ({
            path: issue.path.map(String).join('.'),
            message: issue.message,
          })),
        },
      });
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      // Identifiant mal formé (uuid) ou colonne incohérente.
      if (error.code === 'P2023') {
        return reply.status(400).send({
          error: {
            code: 'INVALID_ID',
            message: 'Identifiant invalide.',
          },
        });
      }
      if (error.code === 'P2002') {
        return reply.status(409).send({
          error: {
            code: 'DUPLICATE',
            message: 'Cette ressource existe déjà.',
          },
        });
      }
      if (error.code === 'P2003') {
        return reply.status(400).send({
          error: {
            code: 'INVALID_REFERENCE',
            message: 'Référence invalide.',
          },
        });
      }
      if (error.code === 'P2025') {
        return reply.status(404).send({
          error: {
            code: 'NOT_FOUND',
            message: 'Ressource introuvable.',
          },
        });
      }
    }

    const maybeError = error instanceof Error ? error : null;
    const statusCode =
      maybeError &&
      'statusCode' in maybeError &&
      typeof maybeError.statusCode === 'number' &&
      maybeError.statusCode < 500
        ? maybeError.statusCode
        : 500;

    if (statusCode >= 500) {
      request.log.error(error);
      return reply.status(500).send({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Une erreur interne est survenue. Réessaie dans un instant.',
        },
      });
    }

    return reply.status(statusCode).send({
      error: {
        code: 'BAD_REQUEST',
        message: maybeError?.message ?? 'Requête invalide.',
      },
    });
  });

  app.setNotFoundHandler((request, reply) => {
    return reply.status(404).send({
      error: {
        code: 'NOT_FOUND',
        message: `Route ${request.method} ${request.url} introuvable.`,
      },
    });
  });

  app.get('/health', async () => ({
    status: 'ok',
    service: 'skillswap-api',
    uptime: Math.round(process.uptime()),
    onlineUsers: onlineCount(),
    timestamp: new Date().toISOString(),
  }));

  app.get('/', async () => ({
    name: 'SkillSwap API',
    version: '1.0.0',
    docs: 'Voir docs/API.md',
    health: '/health',
  }));

  await app.register(authRoutes);
  await app.register(usersRoutes);
  await app.register(skillsRoutes);
  await app.register(sosRoutes);
  await app.register(sessionsRoutes);
  await app.register(reportsRoutes);
  await app.register(notificationsRoutes);
  await app.register(uploadsRoutes);
  await app.register(adminRoutes);

  return app;
}

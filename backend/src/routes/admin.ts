import type { Prisma } from '@prisma/client';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import {
  adminReportSchema,
  adminSkillSchema,
  adminSkillUpdateSchema,
  adminSuspendSchema,
  slugify,
} from '@skillswap/shared';
import { prisma } from '../db';
import { conflict, forbidden, notFound } from '../lib/errors';
import { notifyUser } from '../lib/notifications';
import { reportInclude, serializeReport, userSummarySelect } from '../lib/serialize';
import { requireRole } from '../plugins/auth';
import { parseInput } from '../lib/validate';

const listReportsSchema = z.object({
  status: z.enum(['OPEN', 'REVIEWED', 'DISMISSED', 'ALL']).default('OPEN'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const listUsersSchema = z.object({
  q: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const adminRoutes: FastifyPluginAsync = async (app) => {
  const guard = { preHandler: [app.authenticate, requireRole('ADMIN', 'MODERATOR')] };

  /* ── Tableau de bord ─────────────────────────────────────── */
  app.get('/admin/stats', guard, async () => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const since = new Date(startOfToday);
    since.setDate(since.getDate() - 6);

    const [
      users,
      availableUsers,
      openSos,
      sessionsToday,
      closedCount,
      resolvedCount,
      reportsOpen,
      closedSessions,
      sosRows,
      sessionRows,
      topSkillRows,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { isAvailable: true, isSuspended: false } }),
      prisma.sosRequest.count({ where: { status: 'OPEN', expiresAt: { gt: new Date() } } }),
      prisma.helpSession.count({ where: { startedAt: { gte: startOfToday } } }),
      prisma.helpSession.count({ where: { status: 'CLOSED' } }),
      prisma.helpSession.count({ where: { status: 'CLOSED', resolved: true } }),
      prisma.report.count({ where: { status: 'OPEN' } }),
      prisma.helpSession.findMany({
        where: { status: 'CLOSED' },
        select: { startedAt: true, sos: { select: { createdAt: true } } },
        orderBy: { endedAt: 'desc' },
        take: 500,
      }),
      prisma.sosRequest.findMany({
        where: { createdAt: { gte: since } },
        select: { createdAt: true },
      }),
      prisma.helpSession.findMany({
        where: { startedAt: { gte: since } },
        select: { startedAt: true },
      }),
      prisma.skill.findMany({
        include: { _count: { select: { sosRequests: true } } },
        orderBy: { sosRequests: { _count: 'desc' } },
        take: 5,
      }),
    ]);

    const delays = closedSessions
      .map(
        (session) =>
          (session.startedAt.getTime() - session.sos.createdAt.getTime()) / (60 * 1000),
      )
      .filter((delay) => delay >= 0)
      .sort((a, b) => a - b);

    const median =
      delays.length === 0
        ? null
        : delays.length % 2 === 0
          ? (delays[delays.length / 2 - 1] + delays[delays.length / 2]) / 2
          : delays[Math.floor(delays.length / 2)];

    const daily: Array<{ date: string; sos: number; sessions: number }> = [];
    // Les clés sont calculées en heure locale : le graphe doit finir aujourd’hui,
    // même quand le serveur n’est pas en UTC.
    const localDayKey = (date: Date): string =>
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
        date.getDate(),
      ).padStart(2, '0')}`;

    for (let index = 0; index < 7; index += 1) {
      const day = new Date(since);
      day.setDate(since.getDate() + index);
      const key = localDayKey(day);
      daily.push({
        date: key,
        sos: sosRows.filter((row) => localDayKey(row.createdAt) === key).length,
        sessions: sessionRows.filter((row) => localDayKey(row.startedAt) === key).length,
      });
    }

    return {
      users,
      availableUsers,
      openSos,
      sessionsToday,
      closedSessions: closedCount,
      resolutionRate: closedCount === 0 ? 0 : Math.round((resolvedCount / closedCount) * 100),
      medianTakeoverMinutes: median === null ? null : Math.round(median * 10) / 10,
      reportsOpen,
      topSkills: topSkillRows.map((skill) => ({
        skill: {
          id: skill.id,
          name: skill.name,
          slug: skill.slug,
          category: skill.category,
          icon: skill.icon,
        },
        count: skill._count.sosRequests,
      })),
      daily,
    };
  });

  /* ── Signalements ────────────────────────────────────────── */
  app.get('/admin/reports', guard, async (request) => {
    const query = parseInput(listReportsSchema, request.query);
    const skip = (query.page - 1) * query.limit;
    const where: Prisma.ReportWhereInput =
      query.status === 'ALL' ? {} : { status: query.status };

    const [total, rows] = await Promise.all([
      prisma.report.count({ where }),
      prisma.report.findMany({
        where,
        include: reportInclude,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
      }),
    ]);

    return {
      items: rows.map(serializeReport),
      page: query.page,
      limit: query.limit,
      total,
      hasMore: skip + rows.length < total,
    };
  });

  app.patch('/admin/reports/:id', guard, async (request) => {
    const { id } = request.params as { id: string };
    const input = parseInput(adminReportSchema, request.body);

    const existing = await prisma.report.findUnique({
      where: { id },
      include: reportInclude,
    });
    if (!existing) throw notFound('Signalement introuvable.');

    const report = await prisma.report.update({
      where: { id },
      data: { status: input.status, reviewedAt: new Date() },
      include: reportInclude,
    });

    await notifyUser({
      userId: report.reporterId,
      type: 'REPORT_UPDATE',
      title: 'Signalement traité',
      body:
        input.status === 'REVIEWED'
          ? 'Merci, ton signalement a été examiné par un modérateur.'
          : 'Ton signalement a été classé sans suite.',
      data: { reportId: report.id },
      push: false,
    });

    return serializeReport(report);
  });

  /* ── Catalogue de compétences ────────────────────────────── */
  app.post('/admin/skills', guard, async (request, reply) => {
    const input = parseInput(adminSkillSchema, request.body);
    const slug = input.slug ?? slugify(input.name);

    const duplicate = await prisma.skill.findFirst({
      where: { OR: [{ name: input.name }, { slug }] },
      select: { id: true },
    });
    if (duplicate) throw conflict('Une compétence avec ce nom ou ce slug existe déjà.');

    const skill = await prisma.skill.create({
      data: {
        name: input.name,
        slug,
        category: input.category,
        icon: input.icon ?? null,
      },
    });

    return reply.status(201).send(skill);
  });

  app.patch('/admin/skills/:id', guard, async (request) => {
    const { id } = request.params as { id: string };
    const input = parseInput(adminSkillUpdateSchema, request.body);

    const existing = await prisma.skill.findUnique({ where: { id } });
    if (!existing) throw notFound('Compétence introuvable.');

    const skill = await prisma.skill.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.slug !== undefined ? { slug: input.slug } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.icon !== undefined ? { icon: input.icon } : {}),
      },
    });

    return skill;
  });

  app.delete('/admin/skills/:id', guard, async (request, reply) => {
    const { id } = request.params as { id: string };
    const skill = await prisma.skill.findUnique({
      where: { id },
      include: { _count: { select: { sosRequests: true, users: true } } },
    });
    if (!skill) throw notFound('Compétence introuvable.');
    if (skill._count.sosRequests > 0) {
      throw conflict(
        'Cette compétence est utilisée par des SOS. Archive-la plutôt que de la supprimer.',
        'SKILL_IN_USE',
      );
    }

    await prisma.skill.delete({ where: { id } });
    return reply.status(204).send();
  });

  /* ── Utilisateurs ────────────────────────────────────────── */
  app.get('/admin/users', guard, async (request) => {
    const query = parseInput(listUsersSchema, request.query);
    const skip = (query.page - 1) * query.limit;
    const where: Prisma.UserWhereInput = query.q
      ? {
          OR: [
            { username: { contains: query.q, mode: 'insensitive' } },
            { email: { contains: query.q, mode: 'insensitive' } },
          ],
        }
      : {};

    const [total, rows] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        select: {
          ...userSummarySelect,
          email: true,
          role: true,
          isSuspended: true,
          emailVerified: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
      }),
    ]);

    return {
      items: rows,
      page: query.page,
      limit: query.limit,
      total,
      hasMore: skip + rows.length < total,
    };
  });

  app.patch('/admin/users/:id/suspend', guard, async (request) => {
    const { id } = request.params as { id: string };
    const input = parseInput(adminSuspendSchema, request.body);

    if (id === request.user.id) {
      throw forbidden('Tu ne peux pas suspendre ton propre compte.', 'SELF_SUSPEND');
    }

    const target = await prisma.user.findUnique({ where: { id }, select: { id: true, role: true } });
    if (!target) throw notFound('Utilisateur introuvable.');
    if (target.role === 'ADMIN' && request.user.role !== 'ADMIN') {
      throw forbidden('Seul un administrateur peut suspendre un autre administrateur.');
    }

    const user = await prisma.user.update({
      where: { id },
      data: { isSuspended: input.isSuspended, ...(input.isSuspended ? { isAvailable: false } : {}) },
      select: { id: true, username: true, isSuspended: true },
    });

    if (input.isSuspended) {
      await prisma.refreshToken.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    return user;
  });
};

export default adminRoutes;

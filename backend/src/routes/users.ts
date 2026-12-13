import type { Prisma } from '@prisma/client';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import {
  availabilitySchema,
  updateProfileSchema,
  userSkillsSchema,
} from '@skillswap/shared';
import { prisma } from '../db';
import { badRequest, forbidden, notFound } from '../lib/errors';
import { notifyUser } from '../lib/notifications';
import { broadcastPresence, isUserOnline } from '../realtime';
import { serializeUser, userFullSelect, userSummarySelect } from '../lib/serialize';
import { computeUserStats } from '../lib/stats';
import { parseInput } from '../lib/validate';

const favoriteSchema = z.object({
  title: z.string().trim().min(2, 'Titre trop court.').max(120),
  content: z.string().trim().min(2, 'Contenu trop court.').max(4000),
  sessionId: z.uuid().optional(),
});

const usersRoutes: FastifyPluginAsync = async (app) => {
  /* ── Mon profil ──────────────────────────────────────────── */
  app.get('/users/me', { preHandler: [app.authenticate] }, async (request) => {
    const user = await prisma.user.findUnique({
      where: { id: request.user.id },
      select: userFullSelect,
    });
    if (!user) throw notFound('Profil introuvable.');
    return serializeUser(user);
  });

  app.patch('/users/me', { preHandler: [app.authenticate] }, async (request) => {
    const input = parseInput(updateProfileSchema, request.body);
    const data: Prisma.UserUpdateInput = {};

    if (input.username !== undefined) data.username = input.username;
    if (input.bio !== undefined) data.bio = input.bio || null;
    if (input.studyLevel !== undefined) data.studyLevel = input.studyLevel || null;
    if (input.studyField !== undefined) data.studyField = input.studyField || null;
    if (input.avatarUrl !== undefined) data.avatarUrl = input.avatarUrl || null;
    if (input.seekingSkills !== undefined) data.seekingSkills = input.seekingSkills;
    if (input.pushToken !== undefined) data.pushToken = input.pushToken || null;
    if (input.dnd !== undefined) data.dnd = input.dnd;
    if (input.alertsPerHour !== undefined) data.alertsPerHour = input.alertsPerHour;

    const user = await prisma.user.update({
      where: { id: request.user.id },
      data,
      select: userFullSelect,
    });

    return serializeUser(user);
  });

  /* ── Disponibilité ───────────────────────────────────────── */
  app.patch('/users/me/availability', { preHandler: [app.authenticate] }, async (request) => {
    const { isAvailable } = parseInput(availabilitySchema, request.body);
    await prisma.user.update({
      where: { id: request.user.id },
      data: { isAvailable },
    });

    broadcastPresence({
      userId: request.user.id,
      isAvailable,
      online: isUserOnline(request.user.id),
    });

    return { isAvailable };
  });

  /* ── Portefeuille de compétences ─────────────────────────── */
  app.put('/users/me/skills', { preHandler: [app.authenticate] }, async (request) => {
    const { skills } = parseInput(userSkillsSchema, request.body);
    const skillIds = skills.map((entry) => entry.skillId);

    if (skillIds.length > 0) {
      const found = await prisma.skill.count({ where: { id: { in: skillIds } } });
      if (found !== skillIds.length) {
        throw badRequest('Une des compétences sélectionnées n’existe pas.', 'SKILL_NOT_FOUND');
      }
    }

    await prisma.$transaction([
      prisma.userSkill.deleteMany({ where: { userId: request.user.id } }),
      prisma.userSkill.createMany({
        data: skills.map((entry) => ({
          userId: request.user.id,
          skillId: entry.skillId,
          proficiency: entry.proficiency,
        })),
      }),
    ]);

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: request.user.id },
      select: userFullSelect,
    });

    return serializeUser(user);
  });

  /* ── Statistiques personnelles ───────────────────────────── */
  app.get('/users/me/stats', { preHandler: [app.authenticate] }, async (request) => {
    return computeUserStats(request.user.id);
  });

  /* ── Profil public ───────────────────────────────────────── */
  app.get('/users/:id', { preHandler: [app.authenticate] }, async (request) => {
    const { id } = request.params as { id: string };

    const user = await prisma.user.findUnique({
      where: { id },
      select: { ...userFullSelect, isSuspended: true },
    });
    if (!user || user.isSuspended) throw notFound('Profil introuvable.');

    const { email: _email, ...publicUser } = serializeUser(user);
    const stats = await computeUserStats(id);

    return { user: publicUser, stats };
  });

  /* ── Fiches personnelles (favoris) ──────────────────────── */
  app.get('/users/me/favorites', { preHandler: [app.authenticate] }, async (request) => {
    return prisma.favorite.findMany({
      where: { userId: request.user.id },
      orderBy: { createdAt: 'desc' },
    });
  });

  app.post('/users/me/favorites', { preHandler: [app.authenticate] }, async (request, reply) => {
    const input = parseInput(favoriteSchema, request.body);

    if (input.sessionId) {
      const session = await prisma.helpSession.findUnique({
        where: { id: input.sessionId },
        select: { requesterId: true, helperId: true },
      });
      if (!session) throw notFound('Session introuvable.');
      if (session.requesterId !== request.user.id && session.helperId !== request.user.id) {
        throw forbidden('Tu ne participes pas à cette session.');
      }
    }

    const favorite = await prisma.favorite.create({
      data: {
        userId: request.user.id,
        title: input.title,
        content: input.content,
        sessionId: input.sessionId ?? null,
      },
    });

    return reply.status(201).send(favorite);
  });

  app.delete(
    '/users/me/favorites/:id',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const favorite = await prisma.favorite.findUnique({ where: { id } });
      if (!favorite) throw notFound('Fiche introuvable.');
      if (favorite.userId !== request.user.id) throw forbidden('Cette fiche ne t’appartient pas.');

      await prisma.favorite.delete({ where: { id } });
      return reply.status(204).send();
    },
  );

  /* ── Notifications (alias pratique) ──────────────────────── */
  app.get(
    '/users/me/notifications',
    { preHandler: [app.authenticate] },
    async (request) => {
      return prisma.appNotification.findMany({
        where: { userId: request.user.id },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });
    },
  );

  /* ── Test de notification push ───────────────────────────── */
  app.post(
    '/users/me/test-notification',
    { preHandler: [app.authenticate] },
    async (request) => {
      const self = await prisma.user.findUnique({
        where: { id: request.user.id },
        select: { id: true, username: true },
      });
      await notifyUser({
        userId: request.user.id,
        type: 'TEST',
        title: 'SkillSwap fonctionne',
        body: `Prêt à aider, ${self?.username ?? ''} ? Active ta disponibilité pour recevoir des SOS.`,
        data: { test: true },
      });
      return { message: 'Notification envoyée.' };
    },
  );

  /* ── Suggestions d'aidants (profil détail) ───────────────── */
  app.get(
    '/users/me/helpers',
    { preHandler: [app.authenticate] },
    async (request) => {
      // On suggère des aidants sur les compétences que je cherche vraiment :
      // celles de mes SOS encore ouverts, sinon celles que je veux apprendre.
      const [openSos, me] = await Promise.all([
        prisma.sosRequest.findMany({
          where: { authorId: request.user.id, status: 'OPEN' },
          select: { skills: { select: { skillId: true } } },
        }),
        prisma.user.findUnique({
          where: { id: request.user.id },
          select: { seekingSkills: true },
        }),
      ]);

      const wantedSkillIds = new Set(
        openSos.flatMap((sos) => sos.skills.map((entry) => entry.skillId)),
      );

      if (wantedSkillIds.size === 0 && me?.seekingSkills.length) {
        const wanted = await prisma.skill.findMany({
          where: {
            OR: me.seekingSkills.map((name) => ({
              name: { equals: name, mode: 'insensitive' as const },
            })),
          },
          select: { id: true },
        });
        for (const skill of wanted) wantedSkillIds.add(skill.id);
      }

      if (wantedSkillIds.size === 0) return [];

      return prisma.user.findMany({
        where: {
          id: { not: request.user.id },
          isAvailable: true,
          isSuspended: false,
          skills: { some: { skillId: { in: [...wantedSkillIds] } } },
        },
        select: userSummarySelect,
        take: 10,
        orderBy: { pointsBalance: 'desc' },
      });
    },
  );
};

export default usersRoutes;

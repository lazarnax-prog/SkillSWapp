import type { Prisma } from '@prisma/client';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import {
  closeSessionSchema,
  rateSessionSchema,
  sendSessionMessageSchema,
  EXTENSION_MINUTES,
  remainingSeconds,
} from '@skillswap/shared';
import { prisma } from '../db';
import { conflict, forbidden, notFound } from '../lib/errors';
import { awardSessionRewards } from '../lib/gamification';
import { notifyUser } from '../lib/notifications';
import {
  serializeMessage,
  serializeSession,
  sessionInclude,
  userSummarySelect,
} from '../lib/serialize';
import { emitToSessionAndUsers, emitToUser } from '../realtime';
import { parseInput } from '../lib/validate';

const listSessionsSchema = z.object({
  status: z.enum(['active', 'closed', 'all']).default('all'),
  role: z.enum(['helper', 'requester', 'all']).default('all'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

interface SessionParticipants {
  requesterId: string;
  helperId: string;
}

function assertParticipant(session: SessionParticipants, userId: string): void {
  if (session.requesterId !== userId && session.helperId !== userId) {
    throw forbidden('Cette salle de session est privée.', 'SESSION_FORBIDDEN');
  }
}

const sessionsRoutes: FastifyPluginAsync = async (app) => {
  /* ── Journal des sessions ────────────────────────────────── */
  app.get('/sessions', { preHandler: [app.authenticate] }, async (request) => {
    const query = parseInput(listSessionsSchema, request.query);
    const filters: Prisma.HelpSessionWhereInput[] = [];

    if (query.status !== 'all') {
      filters.push({ status: query.status === 'active' ? 'ACTIVE' : 'CLOSED' });
    }
    if (query.role === 'helper') filters.push({ helperId: request.user.id });
    if (query.role === 'requester') filters.push({ requesterId: request.user.id });
    if (query.role === 'all') {
      filters.push({
        OR: [{ helperId: request.user.id }, { requesterId: request.user.id }],
      });
    }

    const where: Prisma.HelpSessionWhereInput = filters.length > 0 ? { AND: filters } : {};
    const skip = (query.page - 1) * query.limit;

    const [total, rows] = await Promise.all([
      prisma.helpSession.count({ where }),
      prisma.helpSession.findMany({
        where,
        orderBy: { startedAt: 'desc' },
        skip,
        take: query.limit,
        include: sessionInclude(false),
      }),
    ]);

    return {
      items: rows.map(serializeSession),
      page: query.page,
      limit: query.limit,
      total,
      hasMore: skip + rows.length < total,
    };
  });

  /* ── Détail d'une session ────────────────────────────────── */
  app.get('/sessions/:id', { preHandler: [app.authenticate] }, async (request) => {
    const { id } = request.params as { id: string };
    const session = await prisma.helpSession.findUnique({
      where: { id },
      include: sessionInclude(true),
    });
    if (!session) throw notFound('Session introuvable.');
    assertParticipant(session, request.user.id);
    return serializeSession(session);
  });

  /* ── Envoyer un message ──────────────────────────────────── */
  app.post('/sessions/:id/messages', { preHandler: [app.authenticate] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const input = parseInput(sendSessionMessageSchema, request.body);

    const session = await prisma.helpSession.findUnique({
      where: { id },
      select: {
        id: true,
        requesterId: true,
        helperId: true,
        status: true,
        sos: { select: { title: true } },
      },
    });
    if (!session) throw notFound('Session introuvable.');
    assertParticipant(session, request.user.id);
    if (session.status !== 'ACTIVE') {
      throw conflict('Cette session est clôturée.', 'SESSION_CLOSED');
    }

    const message = await prisma.sessionMessage.create({
      data: {
        sessionId: id,
        senderId: request.user.id,
        type: input.type,
        content: input.type === 'CODE' ? input.content || null : input.content || null,
        codeBlock: input.type === 'CODE' ? input.codeBlock || null : null,
        language: input.language || null,
        attachmentUrl: input.attachmentUrl || null,
      },
      include: { sender: { select: userSummarySelect } },
    });

    const dto = serializeMessage(message);
    emitToSessionAndUsers(
      id,
      [session.requesterId, session.helperId],
      'session:message',
      dto,
    );

    return reply.status(201).send(dto);
  });

  /* ── Prolonger de 5 minutes (accord mutuel) ─────────────── */
  app.post('/sessions/:id/extend', { preHandler: [app.authenticate] }, async (request) => {
    const { id } = request.params as { id: string };

    const session = await prisma.helpSession.findUnique({
      where: { id },
      include: {
        requester: { select: userSummarySelect },
        helper: { select: userSummarySelect },
      },
    });
    if (!session) throw notFound('Session introuvable.');
    assertParticipant(session, request.user.id);
    if (session.status !== 'ACTIVE') throw conflict('Session clôturée.', 'SESSION_CLOSED');
    if (session.extended) {
      throw conflict('La prolongation a déjà été utilisée.', 'EXTENSION_ALREADY_USED');
    }

    const otherId =
      session.requesterId === request.user.id ? session.helperId : session.requesterId;
    const me = session.requesterId === request.user.id ? session.requester : session.helper;

    // Demande déjà en attente par l'autre participant → on accepte.
    if (session.extensionRequestedBy && session.extensionRequestedBy !== request.user.id) {
      const newEndsAt = new Date(
        Math.max(session.endsAt.getTime(), Date.now()) + EXTENSION_MINUTES * 60 * 1000,
      );
      await prisma.helpSession.update({
        where: { id },
        data: {
          endsAt: newEndsAt,
          extended: true,
          extensionRequestedBy: null,
        },
      });

      const payload = {
        sessionId: id,
        endsAt: newEndsAt.toISOString(),
        remainingSeconds: remainingSeconds(newEndsAt.toISOString()),
        extended: true,
      };
      emitToSessionAndUsers(id, [session.requesterId, session.helperId], 'session:timer_sync', payload);

      await notifyUser({
        userId: otherId,
        type: 'SESSION_EXTENDED',
        title: 'Session prolongée de 5 min',
        body: 'Vous avez tous les deux accepté la prolongation.',
        data: { sessionId: id },
      });

      return { ...payload, pending: false, accepted: true };
    }

    // Première demande.
    if (!session.extensionRequestedBy) {
      await prisma.helpSession.update({
        where: { id },
        data: { extensionRequestedBy: request.user.id },
      });

      emitToUser(otherId, 'session:extend_requested', {
        sessionId: id,
        requestedBy: request.user.id,
        requestedByName: me.username,
      });

      await notifyUser({
        userId: otherId,
        type: 'EXTENSION_REQUEST',
        title: 'Prolongation demandée',
        body: `${me.username} souhaite ajouter 5 minutes à la session.`,
        data: { sessionId: id },
      });

      return {
        sessionId: id,
        pending: true,
        accepted: false,
        requestedByName: me.username,
        remainingSeconds: remainingSeconds(session.endsAt.toISOString()),
      };
    }

    return {
      sessionId: id,
      pending: true,
      accepted: false,
      requestedByName: me.username,
      remainingSeconds: remainingSeconds(session.endsAt.toISOString()),
    };
  });

  /* ── Clôturer la session ─────────────────────────────────── */
  app.post('/sessions/:id/close', { preHandler: [app.authenticate] }, async (request) => {
    const { id } = request.params as { id: string };
    const input = parseInput(closeSessionSchema, request.body);

    const session = await prisma.helpSession.findUnique({
      where: { id },
      include: {
        requester: { select: userSummarySelect },
        helper: { select: userSummarySelect },
      },
    });
    if (!session) throw notFound('Session introuvable.');
    assertParticipant(session, request.user.id);

    if (session.status === 'CLOSED') {
      const closed = await prisma.helpSession.findUniqueOrThrow({
        where: { id },
        include: sessionInclude(true),
      });
      return { session: serializeSession(closed), rewards: null, alreadyClosed: true };
    }

    const isRequester = session.requesterId === request.user.id;
    const rating = isRequester ? (input.rating ?? null) : session.rating;

    await prisma.$transaction([
      prisma.helpSession.update({
        where: { id },
        data: {
          status: 'CLOSED',
          endedAt: new Date(),
          resolved: input.resolved,
          resolutionNote: input.resolutionNote?.trim() || null,
          rating,
          extensionRequestedBy: null,
        },
      }),
      prisma.sosRequest.update({
        where: { id: session.sosId },
        data: { status: input.resolved ? 'RESOLVED' : 'CANCELLED' },
      }),
    ]);

    const rewards = await awardSessionRewards(id);

    const full = await prisma.helpSession.findUniqueOrThrow({
      where: { id },
      include: sessionInclude(true),
    });
    const dto = serializeSession(full);

    emitToSessionAndUsers(
      id,
      [session.requesterId, session.helperId],
      'session:closed',
      { sessionId: id, session: dto },
    );

    const otherId = isRequester ? session.helperId : session.requesterId;
    await notifyUser({
      userId: otherId,
      type: 'SESSION_CLOSED',
      title: input.resolved ? 'Problème résolu 🎉' : 'Session terminée',
      body: input.resolved
        ? 'La session a été clôturée avec succès. Merci pour votre entraide.'
        : 'La session a été clôturée. N’hésite pas à republier un SOS si besoin.',
      data: { sessionId: id },
    });

    return { session: dto, rewards, alreadyClosed: false };
  });

  /* ── Évaluer la session ──────────────────────────────────── */
  app.post('/sessions/:id/rating', { preHandler: [app.authenticate] }, async (request) => {
    const { id } = request.params as { id: string };
    const input = parseInput(rateSessionSchema, request.body);

    const session = await prisma.helpSession.findUnique({
      where: { id },
      include: {
        helper: { select: userSummarySelect },
        requester: { select: userSummarySelect },
      },
    });
    if (!session) throw notFound('Session introuvable.');
    if (session.requesterId !== request.user.id) {
      throw forbidden('Seul le demandeur peut évaluer son aidant.', 'RATING_FORBIDDEN');
    }
    if (session.status !== 'CLOSED') {
      throw conflict('La session doit être clôturée avant d’être évaluée.', 'SESSION_ACTIVE');
    }

    await prisma.helpSession.update({
      where: { id },
      data: {
        rating: input.rating,
        ...(input.resolutionNote ? { resolutionNote: input.resolutionNote } : {}),
      },
    });

    await awardSessionRewards(id);

    await notifyUser({
      userId: session.helperId,
      type: 'RATING',
      title: 'Nouvelle évaluation',
      body: `${session.requester.username} t’a attribué ${input.rating}/5.`,
      data: { sessionId: id, rating: input.rating },
    });

    const updated = await prisma.helpSession.findUniqueOrThrow({
      where: { id },
      include: sessionInclude(true),
    });
    return serializeSession(updated);
  });

  /* ── Enregistrer une fiche solution ─────────────────────── */
  app.post('/sessions/:id/favorite', { preHandler: [app.authenticate] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const session = await prisma.helpSession.findUnique({
      where: { id },
      include: { sos: { select: { title: true, description: true, codeSnippet: true } } },
    });
    if (!session) throw notFound('Session introuvable.');
    assertParticipant(session, request.user.id);

    const existing = await prisma.favorite.findFirst({
      where: { userId: request.user.id, sessionId: id },
    });
    if (existing) return reply.status(200).send(existing);

    const favorite = await prisma.favorite.create({
      data: {
        userId: request.user.id,
        sessionId: id,
        title: session.sos.title,
        content:
          session.resolutionNote?.trim() ||
          session.sos.description ||
          'Solution partagée pendant la session.',
        },
    });

    return reply.status(201).send(favorite);
  });
};

export default sessionsRoutes;

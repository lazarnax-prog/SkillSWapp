import type { Prisma } from '@prisma/client';
import type { FastifyPluginAsync } from 'fastify';
import {
  acceptOfferSchema,
  createOfferSchema,
  createSosSchema,
  listSosQuerySchema,
} from '@skillswap/shared';
import { prisma } from '../db';
import { env } from '../env';
import { dispatchSosAlerts } from '../lib/alerts';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors';
import { notifyUser } from '../lib/notifications';
import {
  serializeOffer,
  serializeSession,
  serializeSosDetail,
  serializeSosList,
  sessionInclude,
  sosDetailInclude,
  sosListInclude,
  userSummarySelect,
} from '../lib/serialize';
import { emitToUser } from '../realtime';
import { parseInput } from '../lib/validate';

const sosRoutes: FastifyPluginAsync = async (app) => {
  /* ── Fil des SOS ─────────────────────────────────────────── */
  app.get('/sos', { preHandler: [app.authenticate] }, async (request) => {
    const query = parseInput(listSosQuerySchema, request.query);
    const filters: Prisma.SosRequestWhereInput[] = [];

    if (query.status !== 'all') {
      filters.push({ status: query.status });
      if (query.status === 'OPEN') {
        filters.push({ expiresAt: { gt: new Date() } });
      }
    }
    if (query.mine) filters.push({ authorId: request.user.id });
    if (query.skill) filters.push({ skills: { some: { skill: { slug: query.skill } } } });
    if (query.matched) {
      filters.push({
        skills: { some: { skill: { users: { some: { userId: request.user.id } } } } },
      });
    }
    if (query.q) {
      filters.push({
        OR: [
          { title: { contains: query.q, mode: 'insensitive' } },
          { description: { contains: query.q, mode: 'insensitive' } },
          { skills: { some: { skill: { name: { contains: query.q, mode: 'insensitive' } } } } },
        ],
      });
    }

    const where: Prisma.SosRequestWhereInput = filters.length > 0 ? { AND: filters } : {};
    const skip = (query.page - 1) * query.limit;

    const [total, rows] = await Promise.all([
      prisma.sosRequest.count({ where }),
      prisma.sosRequest.findMany({
        where,
        orderBy:
          query.sort === 'urgent'
            ? [{ urgency: 'desc' }, { createdAt: 'desc' }]
            : [{ createdAt: 'desc' }],
        skip,
        take: query.limit,
        include: sosListInclude(request.user.id),
      }),
    ]);

    return {
      items: rows.map(serializeSosList),
      page: query.page,
      limit: query.limit,
      total,
      hasMore: skip + rows.length < total,
    };
  });

  /* ── Détail d'un SOS ─────────────────────────────────────── */
  app.get('/sos/:id', { preHandler: [app.authenticate] }, async (request) => {
    const { id } = request.params as { id: string };
    const sos = await prisma.sosRequest.findUnique({
      where: { id },
      include: sosDetailInclude,
    });
    if (!sos) throw notFound('Ce SOS n’existe plus.');

    const dto = serializeSosDetail(sos, request.user.id);
    const isAuthor = sos.authorId === request.user.id;
    if (!isAuthor) {
      dto.offers = (dto.offers ?? []).filter((offer) => offer.helper.id === request.user.id);
    }
    return dto;
  });

  /* ── Publication d'un SOS ────────────────────────────────── */
  app.post('/sos', { preHandler: [app.authenticate] }, async (request, reply) => {
    const input = parseInput(createSosSchema, request.body);

    const skills = await prisma.skill.findMany({
      where: { id: { in: input.skillIds } },
      select: { id: true, name: true },
    });
    if (skills.length !== input.skillIds.length) {
      throw badRequest('Une des compétences sélectionnées est inconnue.', 'SKILL_NOT_FOUND');
    }

    const openCount = await prisma.sosRequest.count({
      where: { authorId: request.user.id, status: 'OPEN' },
    });
    if (openCount >= 3) {
      throw conflict(
        'Tu as déjà 3 SOS ouverts. Clôture-en un avant d’en publier un nouveau.',
        'TOO_MANY_OPEN_SOS',
      );
    }

    const expiresAt = new Date(Date.now() + env.SOS_TTL_MINUTES * 60 * 1000);
    const sos = await prisma.sosRequest.create({
      data: {
        authorId: request.user.id,
        title: input.title,
        description: input.description,
        codeSnippet: input.codeSnippet || null,
        language: input.language || null,
        attachmentUrl: input.attachmentUrl || null,
        urgency: input.urgency,
        durationMinutes: input.durationMinutes,
        expiresAt,
        skills: { create: input.skillIds.map((skillId) => ({ skillId })) },
      },
      include: sosDetailInclude,
    });

    const dto = serializeSosDetail(sos, request.user.id);
    const alerted = await dispatchSosAlerts(dto, input.skillIds, request.user.id);

    return reply.status(201).send({ ...dto, alertedHelpers: alerted });
  });

  /* ── Proposer son aide ───────────────────────────────────── */
  app.post('/sos/:id/offers', { preHandler: [app.authenticate] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const input = parseInput(createOfferSchema, request.body);

    const sos = await prisma.sosRequest.findUnique({
      where: { id },
      select: {
        id: true,
        authorId: true,
        title: true,
        status: true,
        expiresAt: true,
        author: { select: { username: true } },
      },
    });
    if (!sos) throw notFound('Ce SOS n’existe plus.');
    if (sos.authorId === request.user.id) {
      throw badRequest('Tu ne peux pas proposer ton aide sur ton propre SOS.', 'OWN_SOS');
    }
    if (sos.status !== 'OPEN') {
      throw conflict('Ce SOS n’est plus ouvert.', 'SOS_NOT_OPEN');
    }
    if (sos.expiresAt.getTime() < Date.now()) {
      await prisma.sosRequest.update({ where: { id }, data: { status: 'EXPIRED' } });
      throw conflict('Ce SOS a expiré.', 'SOS_EXPIRED');
    }

    const existing = await prisma.sosOffer.findUnique({
      where: { sosId_helperId: { sosId: id, helperId: request.user.id } },
    });
    if (existing) {
      throw conflict('Tu as déjà proposé ton aide pour ce SOS.', 'OFFER_ALREADY_EXISTS');
    }

    const offer = await prisma.sosOffer.create({
      data: {
        sosId: id,
        helperId: request.user.id,
        message: input.message || null,
      },
      include: { helper: { select: userSummarySelect } },
    });

    const dto = serializeOffer(offer);
    emitToUser(sos.authorId, 'sos:offer', { sosId: id, offer: dto });
    await notifyUser({
      userId: sos.authorId,
      type: 'SOS_OFFER',
      title: 'Quelqu’un peut t’aider',
      body: `${offer.helper.username} propose son aide pour « ${sos.title} ».`,
      data: { sosId: id, offerId: offer.id },
    });

    return reply.status(201).send(dto);
  });

  /* ── Accepter une proposition ────────────────────────────── */
  app.post('/sos/:id/accept', { preHandler: [app.authenticate] }, async (request) => {
    const { id } = request.params as { id: string };
    const { offerId } = parseInput(acceptOfferSchema, request.body);

    const sos = await prisma.sosRequest.findUnique({
      where: { id },
      include: {
        offers: { include: { helper: { select: userSummarySelect } } },
        author: { select: { username: true } },
      },
    });
    if (!sos) throw notFound('Ce SOS n’existe plus.');
    if (sos.authorId !== request.user.id) {
      throw forbidden('Seul l’auteur du SOS peut accepter une proposition.');
    }
    if (sos.status !== 'OPEN') {
      throw conflict('Ce SOS a déjà été pris en charge.', 'SOS_NOT_OPEN');
    }
    if (sos.expiresAt.getTime() < Date.now()) {
      await prisma.sosRequest.update({ where: { id }, data: { status: 'EXPIRED' } });
      throw conflict('Ce SOS a expiré.', 'SOS_EXPIRED');
    }

    const offer = sos.offers.find((entry) => entry.id === offerId && entry.status === 'PENDING');
    if (!offer) throw notFound('Proposition introuvable ou déjà traitée.');

    const now = new Date();
    const session = await prisma.$transaction(async (tx) => {
      await tx.sosOffer.updateMany({
        where: { sosId: id, status: 'PENDING', id: { not: offer.id } },
        data: { status: 'DECLINED' },
      });
      await tx.sosOffer.update({
        where: { id: offer.id },
        data: { status: 'ACCEPTED' },
      });
      await tx.sosRequest.update({
        where: { id },
        data: { status: 'IN_PROGRESS' },
      });
      return tx.helpSession.create({
        data: {
          sosId: id,
          requesterId: request.user.id,
          helperId: offer.helperId,
          startedAt: now,
          endsAt: new Date(now.getTime() + sos.durationMinutes * 60 * 1000),
          durationMinutes: sos.durationMinutes,
        },
        include: sessionInclude(true),
      });
    });

    const sessionDto = serializeSession(session);

    emitToUser(offer.helperId, 'sos:accepted', {
      sosId: id,
      sessionId: session.id,
      session: sessionDto,
    });
    emitToUser(request.user.id, 'sos:accepted', {
      sosId: id,
      sessionId: session.id,
      session: sessionDto,
    });

    await notifyUser({
      userId: offer.helperId,
      type: 'SOS_ACCEPTED',
      title: 'Ton aide est acceptée !',
      body: `${sos.author.username} t’attend dans la salle de session.`,
      data: { sessionId: session.id, sosId: id },
    });

    return sessionDto;
  });

  /* ── Annuler son SOS ─────────────────────────────────────── */
  app.post('/sos/:id/cancel', { preHandler: [app.authenticate] }, async (request) => {
    const { id } = request.params as { id: string };

    const sos = await prisma.sosRequest.findUnique({
      where: { id },
      include: {
        offers: { where: { status: 'PENDING' }, select: { helperId: true } },
        session: { select: { id: true } },
      },
    });
    if (!sos) throw notFound('Ce SOS n’existe plus.');
    if (sos.authorId !== request.user.id) {
      throw forbidden('Seul l’auteur peut annuler ce SOS.');
    }
    if (sos.session) {
      throw conflict('Une session est en cours : clôture-la plutôt.', 'SESSION_ACTIVE');
    }
    if (sos.status !== 'OPEN') {
      throw conflict('Ce SOS ne peut plus être annulé.', 'SOS_NOT_CANCELLABLE');
    }

    await prisma.$transaction([
      prisma.sosOffer.updateMany({
        where: { sosId: id, status: 'PENDING' },
        data: { status: 'DECLINED' },
      }),
      prisma.sosRequest.update({ where: { id }, data: { status: 'CANCELLED' } }),
    ]);

    for (const offer of sos.offers) {
      emitToUser(offer.helperId, 'sos:expired', { sosId: id });
    }

    const updated = await prisma.sosRequest.findUniqueOrThrow({
      where: { id },
      include: sosDetailInclude,
    });
    return serializeSosDetail(updated, request.user.id);
  });
};

const selectUserSummaryInline = userSummarySelect;

export default sosRoutes;

import type { FastifyPluginAsync } from 'fastify';
import { reportSchema } from '@skillswap/shared';
import { prisma } from '../db';
import { badRequest, forbidden, notFound } from '../lib/errors';
import { notifyUser } from '../lib/notifications';
import { reportInclude, serializeReport } from '../lib/serialize';
import { parseInput } from '../lib/validate';

const reportsRoutes: FastifyPluginAsync = async (app) => {
  app.post('/reports', { preHandler: [app.authenticate] }, async (request, reply) => {
    const input = parseInput(reportSchema, request.body);

    if (input.reportedUserId && input.reportedUserId === request.user.id) {
      throw badRequest('Tu ne peux pas te signaler toi-même.', 'SELF_REPORT');
    }

    if (input.reportedUserId) {
      const target = await prisma.user.findUnique({
        where: { id: input.reportedUserId },
        select: { id: true },
      });
      if (!target) throw notFound('Utilisateur introuvable.');
    }

    if (input.sosId) {
      const sos = await prisma.sosRequest.findUnique({
        where: { id: input.sosId },
        select: { id: true, authorId: true },
      });
      if (!sos) throw notFound('SOS introuvable.');
      if (sos.authorId === request.user.id) {
        throw badRequest('Tu ne peux pas signaler ton propre SOS.', 'SELF_REPORT');
      }
    }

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

    const report = await prisma.report.create({
      data: {
        reporterId: request.user.id,
        reportedUserId: input.reportedUserId ?? null,
        sosId: input.sosId ?? null,
        sessionId: input.sessionId ?? null,
        reason: input.reason,
        details: input.details || null,
      },
      include: reportInclude,
    });

    const moderators = await prisma.user.findMany({
      where: { role: { in: ['MODERATOR', 'ADMIN'] }, isSuspended: false },
      select: { id: true },
    });
    await Promise.all(
      moderators.map((moderator) =>
        notifyUser({
          userId: moderator.id,
          type: 'REPORT',
          title: 'Nouveau signalement',
          body: `Motif : ${input.reason}.`,
          data: { reportId: report.id },
          push: false,
        }),
      ),
    );

    return reply.status(201).send(serializeReport(report));
  });

  app.get('/reports/me', { preHandler: [app.authenticate] }, async (request) => {
    const reports = await prisma.report.findMany({
      where: { reporterId: request.user.id },
      include: reportInclude,
      orderBy: { createdAt: 'desc' },
    });
    return reports.map(serializeReport);
  });
};

export default reportsRoutes;

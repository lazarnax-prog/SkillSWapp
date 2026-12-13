import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { prisma } from '../db';
import { notFound } from '../lib/errors';
import { serializeNotification } from '../lib/serialize';
import { parseInput } from '../lib/validate';

const listNotificationsSchema = z.object({
  unread: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

const notificationsRoutes: FastifyPluginAsync = async (app) => {
  app.get('/notifications', { preHandler: [app.authenticate] }, async (request) => {
    const query = parseInput(listNotificationsSchema, request.query);
    const notifications = await prisma.appNotification.findMany({
      where: {
        userId: request.user.id,
        ...(query.unread ? { read: false } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: query.limit,
    });
    return notifications.map(serializeNotification);
  });

  app.get('/notifications/unread-count', { preHandler: [app.authenticate] }, async (request) => {
    const count = await prisma.appNotification.count({
      where: { userId: request.user.id, read: false },
    });
    return { count };
  });

  app.post(
    '/notifications/:id/read',
    { preHandler: [app.authenticate] },
    async (request) => {
      const { id } = request.params as { id: string };
      const notification = await prisma.appNotification.findUnique({ where: { id } });
      if (!notification || notification.userId !== request.user.id) {
        throw notFound('Notification introuvable.');
      }
      const updated = await prisma.appNotification.update({
        where: { id },
        data: { read: true },
      });
      return serializeNotification(updated);
    },
  );

  app.post('/notifications/read-all', { preHandler: [app.authenticate] }, async (request) => {
    const result = await prisma.appNotification.updateMany({
      where: { userId: request.user.id, read: false },
      data: { read: true },
    });
    return { updated: result.count };
  });
};

export default notificationsRoutes;

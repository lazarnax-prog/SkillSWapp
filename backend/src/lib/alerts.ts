import type { SosDto } from '@skillswap/shared';
import { prisma } from '../db';
import { env } from '../env';
import { emitToUser } from '../realtime';
import { notifyUser } from './notifications';

/**
 * Diffuse un nouveau SOS aux aidants disponibles possédant au moins une
 * des compétences demandées, en respectant le plafond d'alertes/heure
 * et le mode Ne pas déranger.
 */
export async function dispatchSosAlerts(
  sos: SosDto,
  skillIds: string[],
  authorId: string,
): Promise<number> {
  const helpers = await prisma.user.findMany({
    where: {
      id: { not: authorId },
      isAvailable: true,
      dnd: false,
      isSuspended: false,
      skills: { some: { skillId: { in: skillIds } } },
    },
    select: { id: true, alertsPerHour: true },
    take: 200,
  });

  if (helpers.length === 0) return 0;

  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const alertCounts = await prisma.appNotification.groupBy({
    by: ['userId'],
    where: {
      userId: { in: helpers.map((helper) => helper.id) },
      type: 'SOS_ALERT',
      createdAt: { gte: oneHourAgo },
    },
    _count: { _all: true },
  });
  const countByUser = new Map(alertCounts.map((row) => [row.userId, row._count._all]));

  let sent = 0;
  for (const helper of helpers) {
    const limit = helper.alertsPerHour ?? env.MAX_ALERTS_PER_HOUR;
    if (limit <= 0) continue;
    if ((countByUser.get(helper.id) ?? 0) >= limit) continue;

    emitToUser(helper.id, 'sos:created', sos);
    await notifyUser({
      userId: helper.id,
      type: 'SOS_ALERT',
      title: 'Un SOS pour toi',
      body: `${sos.author.username} a besoin d’aide : ${sos.title}`,
      data: { sosId: sos.id },
    });
    sent += 1;
  }

  return sent;
}

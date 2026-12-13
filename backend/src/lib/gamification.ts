import { POINTS, type BadgeCode } from '@skillswap/shared';
import { prisma } from '../db';
import { notifyUser } from './notifications';

interface RewardResult {
  helperPoints: number;
  requesterPoints: number;
  newBadges: Array<{ code: string; label: string; description: string; icon: string }>;
}

async function addPoints(
  userId: string,
  sessionId: string,
  deltaPoints: number,
  reason: string,
): Promise<boolean> {
  if (deltaPoints <= 0) return false;
  const existing = await prisma.pointsLog.findFirst({
    where: { userId, sessionId, reason },
    select: { id: true },
  });
  if (existing) return false;

  await prisma.$transaction([
    prisma.pointsLog.create({ data: { userId, sessionId, deltaPoints, reason } }),
    prisma.user.update({
      where: { id: userId },
      data: { pointsBalance: { increment: deltaPoints } },
    }),
  ]);
  return true;
}

/**
 * Attribue les points d'entraide et vérifie les badges après clôture
 * d'une session résolue. Idempotent grâce à points_log.
 */
export async function awardSessionRewards(sessionId: string): Promise<RewardResult> {
  const session = await prisma.helpSession.findUnique({
    where: { id: sessionId },
    include: {
      sos: { select: { title: true, skills: { select: { skill: { select: { slug: true } } } } } },
      helper: { select: { id: true, username: true } },
      requester: { select: { id: true, username: true } },
    },
  });

  if (!session || session.status !== 'CLOSED') {
    return { helperPoints: 0, requesterPoints: 0, newBadges: [] };
  }

  const helperPoints = session.resolved ? POINTS.HELPER_RESOLVED : POINTS.HELPER_UNRESOLVED;
  const requesterPoints = POINTS.REQUESTER_CLOSED;

  const helperPointsAdded = await addPoints(
    session.helperId,
    session.id,
    helperPoints,
    'SESSION_HELP',
  );
  await addPoints(session.requesterId, session.id, requesterPoints, 'SESSION_REQUEST');
  const newBadges: RewardResult['newBadges'] = [];
  const closedHelped = await prisma.helpSession.count({
    where: { helperId: session.helperId, status: 'CLOSED' },
  });
  const closedRequested = await prisma.helpSession.count({
    where: { requesterId: session.requesterId, status: 'CLOSED' },
  });

  const [sqlResolved, fastSessions, ratingAggregate] = await Promise.all([
    prisma.helpSession.count({
      where: {
        helperId: session.helperId,
        status: 'CLOSED',
        resolved: true,
        sos: {
          skills: {
            some: { skill: { slug: { in: ['sql', 'postgresql', 'modelisation-bdd'] } } },
          },
        },
      },
    }),
    prisma.helpSession.findMany({
      where: { helperId: session.helperId, status: 'CLOSED' },
      select: { startedAt: true, sos: { select: { createdAt: true } } },
      take: 200,
    }),
    prisma.helpSession.aggregate({
      where: { helperId: session.helperId, rating: { not: null } },
      _avg: { rating: true },
      _count: { rating: true },
    }),
  ]);

  const fastCount = fastSessions.filter(
    (item) => item.startedAt.getTime() - item.sos.createdAt.getTime() <= 10 * 60 * 1000,
  ).length;

  const conditions: Array<{ code: BadgeCode; unlocked: boolean }> = [
    { code: 'FIRST_HELP', unlocked: closedHelped >= 1 },
    { code: 'HELPER_5', unlocked: closedHelped >= 5 },
    { code: 'HELPER_10', unlocked: closedHelped >= 10 },
    { code: 'SQL_FIXER', unlocked: sqlResolved >= 3 },
    { code: 'FAST_RESPONDER', unlocked: fastCount >= 3 },
    {
      code: 'PEDAGOGUE',
      unlocked:
        (ratingAggregate._count.rating ?? 0) >= 5 &&
        (ratingAggregate._avg.rating ?? 0) >= 4.5,
    },
    { code: 'RECIPROCAL', unlocked: closedHelped >= 1 && closedRequested >= 1 },
  ];

  const unlockedCodes = conditions.filter((entry) => entry.unlocked).map((entry) => entry.code);
  if (unlockedCodes.length > 0) {
    const badges = await prisma.badge.findMany({ where: { code: { in: unlockedCodes } } });
    for (const badge of badges) {
      const existing = await prisma.userBadge.findUnique({
        where: { userId_badgeId: { userId: session.helperId, badgeId: badge.id } },
      });
      if (existing) continue;

      await prisma.userBadge.create({
        data: { userId: session.helperId, badgeId: badge.id, sessionId: session.id },
      });
      newBadges.push({
        code: badge.code,
        label: badge.label,
        description: badge.description,
        icon: badge.icon,
      });
      await notifyUser({
        userId: session.helperId,
        type: 'BADGE',
        title: 'Nouveau badge débloqué',
        body: `${badge.label} — ${badge.description}`,
        data: { badgeCode: badge.code },
      });
    }
  }

  if (helperPointsAdded) {
    await notifyUser({
      userId: session.helperId,
      type: 'POINTS',
      title: session.resolved ? 'Merci pour ton aide !' : 'Session terminée',
      body: `+${helperPoints} points d’entraide pour « ${session.sos.title} ».`,
      data: { sessionId: session.id, points: helperPoints },
    });
  }

  return { helperPoints, requesterPoints, newBadges };
}

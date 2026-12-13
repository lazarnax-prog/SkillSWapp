import type { SkillDto, UserStatsDto } from '@skillswap/shared';
import { prisma } from '../db';

export async function computeUserStats(userId: string): Promise<UserStatsDto> {
  const [helpedClosed, requestedCount, ratings, badgeRows] = await Promise.all([
    prisma.helpSession.findMany({
      where: { helperId: userId, status: 'CLOSED' },
      select: {
        resolved: true,
        durationMinutes: true,
        sos: { select: { skills: { select: { skill: true } } } },
      },
    }),
    prisma.helpSession.count({ where: { requesterId: userId, status: 'CLOSED' } }),
    prisma.helpSession.aggregate({
      where: { helperId: userId, rating: { not: null } },
      _avg: { rating: true },
      _count: { rating: true },
    }),
    prisma.userBadge.findMany({
      where: { userId },
      include: { badge: true },
      orderBy: { awardedAt: 'desc' },
    }),
  ]);

  const resolvedCount = helpedClosed.filter((session) => session.resolved).length;
  const totalMinutes = helpedClosed.reduce((sum, session) => sum + session.durationMinutes, 0);

  const skillCounts = new Map<string, { skill: SkillDto; count: number }>();
  for (const session of helpedClosed) {
    if (!session.resolved) continue;
    for (const entry of session.sos.skills) {
      const current = skillCounts.get(entry.skill.id);
      if (current) {
        current.count += 1;
      } else {
        skillCounts.set(entry.skill.id, {
          skill: {
            id: entry.skill.id,
            name: entry.skill.name,
            slug: entry.skill.slug,
            category: entry.skill.category,
            icon: entry.skill.icon,
          },
          count: 1,
        });
      }
    }
  }

  return {
    pointsBalance: await getPoints(userId),
    sessionsHelped: helpedClosed.length,
    sessionsRequested: requestedCount,
    resolvedSessions: resolvedCount,
    resolutionRate:
      helpedClosed.length === 0 ? 0 : Math.round((resolvedCount / helpedClosed.length) * 100),
    averageRating:
      ratings._count.rating > 0 && ratings._avg.rating !== null
        ? Math.round(ratings._avg.rating * 10) / 10
        : null,
    ratingCount: ratings._count.rating,
    totalMinutes,
    badges: badgeRows.map((row) => ({
      code: row.badge.code,
      label: row.badge.label,
      description: row.badge.description,
      icon: row.badge.icon,
      awardedAt: row.awardedAt.toISOString(),
    })),
    topSkills: [...skillCounts.values()].sort((a, b) => b.count - a.count).slice(0, 5),
  };
}

async function getPoints(userId: string): Promise<number> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { pointsBalance: true } });
  return user?.pointsBalance ?? 0;
}

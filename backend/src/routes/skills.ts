import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { prisma } from '../db';
import { serializeSkill } from '../lib/serialize';
import { parseInput } from '../lib/validate';

const skillsQuerySchema = z.object({
  q: z.string().trim().max(60).optional(),
  category: z.string().trim().max(60).optional(),
  popular: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  limit: z.coerce.number().int().min(1).max(100).default(100),
});

const skillsRoutes: FastifyPluginAsync = async (app) => {
  app.get('/skills', async (request) => {
    const query = parseInput(skillsQuerySchema, request.query);

    const skills = await prisma.skill.findMany({
      where: {
        ...(query.category ? { category: query.category } : {}),
        ...(query.q
          ? {
              OR: [
                { name: { contains: query.q, mode: 'insensitive' as const } },
                { category: { contains: query.q, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      },
      orderBy: query.popular
        ? [{ users: { _count: 'desc' } }, { name: 'asc' }]
        : [{ category: 'asc' }, { name: 'asc' }],
      take: query.limit,
    });

    return skills.map(serializeSkill);
  });

  app.get('/skills/categories', async () => {
    const rows = await prisma.skill.groupBy({
      by: ['category'],
      _count: { _all: true },
      orderBy: { category: 'asc' },
    });

    return rows.map((row) => ({ name: row.category, count: row._count._all }));
  });
};

export default skillsRoutes;

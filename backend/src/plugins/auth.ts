import type { FastifyPluginAsync, preHandlerHookHandler } from 'fastify';
import fp from 'fastify-plugin';
import type { Role } from '@skillswap/shared';
import { prisma } from '../db';
import { forbidden, unauthorized } from '../lib/errors';
import { verifyAccessToken } from '../lib/security';

const authPlugin: FastifyPluginAsync = async (app) => {
  app.decorateRequest('user', null as never);

  app.decorate('authenticate', async (request) => {
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      throw unauthorized('Jeton d’accès manquant.', 'TOKEN_MISSING');
    }

    const payload = verifyAccessToken(header.slice('Bearer '.length));
    const user = await prisma.user.findUnique({
      where: { id: payload.id },
      select: { id: true, role: true, isSuspended: true },
    });

    if (!user) throw unauthorized('Compte introuvable.', 'USER_NOT_FOUND');
    if (user.isSuspended) {
      throw forbidden('Ce compte est suspendu. Contacte un modérateur.', 'ACCOUNT_SUSPENDED');
    }

    request.user = { id: user.id, role: user.role };
  });
};

export function requireRole(...roles: Role[]): preHandlerHookHandler {
  return async (request) => {
    if (!roles.includes(request.user.role)) {
      throw forbidden('Tu n’as pas les droits pour cette action.', 'ROLE_FORBIDDEN');
    }
  };
}

export default fp(authPlugin, { name: 'skillswap-auth' });

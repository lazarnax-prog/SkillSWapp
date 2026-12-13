import type { preHandlerHookHandler } from 'fastify';
import type { Role } from '@skillswap/shared';

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: preHandlerHookHandler;
  }

  interface FastifyRequest {
    user: {
      id: string;
      role: Role;
    };
  }
}

export {};

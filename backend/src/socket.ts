import type { DefaultEventsMap, Socket } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '@skillswap/shared';
import { remainingSeconds } from '@skillswap/shared';
import { prisma } from './db';
import {
  broadcastPresence,
  emitToAll,
  registerSocket,
  sessionRoom,
  unregisterSocket,
  userRoom,
  type SkillSwapServer,
} from './realtime';
import { verifyAccessToken } from './lib/security';

interface SocketData {
  user: {
    id: string;
    username: string;
    isAvailable: boolean;
  };
}

type AppSocket = Socket<ClientToServerEvents, ServerToClientEvents, DefaultEventsMap, SocketData>;

export function attachSocket(io: SkillSwapServer): void {
  io.use(async (socket, next) => {
    try {
      const auth = socket.handshake.auth as { token?: string } | undefined;
      const header = socket.handshake.headers.authorization;
      const token =
        auth?.token ?? (header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : null);

      if (!token) {
        next(new Error('TOKEN_MISSING'));
        return;
      }

      const payload = verifyAccessToken(token);
      const user = await prisma.user.findUnique({
        where: { id: payload.id },
        select: { id: true, username: true, isAvailable: true, isSuspended: true },
      });

      if (!user) {
        next(new Error('USER_NOT_FOUND'));
        return;
      }
      if (user.isSuspended) {
        next(new Error('ACCOUNT_SUSPENDED'));
        return;
      }

      socket.data.user = {
        id: user.id,
        username: user.username,
        isAvailable: user.isAvailable,
      };
      next();
    } catch {
      next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', (socket: AppSocket) => {
    const user = socket.data.user;
    registerSocket(user.id, socket.id);
    void socket.join(userRoom(user.id));

    emitToAll('presence:update', {
      userId: user.id,
      isAvailable: user.isAvailable,
      online: true,
    });

    socket.on('session:join', async (payload, ack) => {
      try {
        const sessionId = typeof payload?.sessionId === 'string' ? payload.sessionId : '';
        if (!sessionId) {
          ack?.(false);
          return;
        }

        const session = await prisma.helpSession.findUnique({
          where: { id: sessionId },
          select: {
            id: true,
            requesterId: true,
            helperId: true,
            status: true,
            endsAt: true,
            extended: true,
          },
        });

        if (
          !session ||
          (session.requesterId !== user.id && session.helperId !== user.id)
        ) {
          ack?.(false);
          return;
        }

        void socket.join(sessionRoom(sessionId));
        socket.emit('session:timer_sync', {
          sessionId,
          endsAt: session.endsAt.toISOString(),
          remainingSeconds: remainingSeconds(session.endsAt.toISOString()),
          extended: session.extended,
        });
        ack?.(true);
      } catch {
        ack?.(false);
      }
    });

    socket.on('session:leave', (payload) => {
      if (payload?.sessionId) {
        void socket.leave(sessionRoom(payload.sessionId));
      }
    });

    socket.on('session:typing', (payload) => {
      if (!payload?.sessionId) return;
      if (!socket.rooms.has(sessionRoom(payload.sessionId))) return;
      socket.to(sessionRoom(payload.sessionId)).emit('session:typing', {
        sessionId: payload.sessionId,
        userId: user.id,
        username: user.username,
        isTyping: Boolean(payload.isTyping),
      });
    });

    socket.on('disconnect', () => {
      const wasLast = unregisterSocket(user.id, socket.id);
      if (wasLast) {
        emitToAll('presence:update', {
          userId: user.id,
          isAvailable: user.isAvailable,
          online: false,
        });
      }
    });
  });
}

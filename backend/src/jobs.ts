import { remainingSeconds, TIMER_WARNING_SECONDS } from '@skillswap/shared';
import { prisma } from './db';
import { notifyUser } from './lib/notifications';
import {
  serializeMessage,
  serializeSession,
  sessionInclude,
  userSummarySelect,
} from './lib/serialize';
import { emitToSessionAndUsers, emitToUser } from './realtime';

const warnedSessions = new Set<string>();

async function expireSosRequests(): Promise<void> {
  const now = new Date();
  const expired = await prisma.sosRequest.findMany({
    where: { status: 'OPEN', expiresAt: { lt: now } },
    select: {
      id: true,
      authorId: true,
      title: true,
      offers: { where: { status: 'PENDING' }, select: { helperId: true } },
    },
    take: 100,
  });

  if (expired.length === 0) return;

  const ids = expired.map((sos) => sos.id);
  await prisma.$transaction([
    prisma.sosOffer.updateMany({
      where: { sosId: { in: ids }, status: 'PENDING' },
      data: { status: 'DECLINED' },
    }),
    prisma.sosRequest.updateMany({
      where: { id: { in: ids } },
      data: { status: 'EXPIRED' },
    }),
  ]);

  for (const sos of expired) {
    for (const offer of sos.offers) {
      emitToUser(offer.helperId, 'sos:expired', { sosId: sos.id });
    }
    await notifyUser({
      userId: sos.authorId,
      type: 'SOS_EXPIRED',
      title: 'Ton SOS a expiré',
      body: `« ${sos.title} » n’a pas trouvé preneur. Republie quand tu veux.`,
      data: { sosId: sos.id },
      push: false,
    });
  }
}

async function syncSessionTimers(): Promise<void> {
  const sessions = await prisma.helpSession.findMany({
    where: { status: 'ACTIVE' },
    select: {
      id: true,
      requesterId: true,
      helperId: true,
      endsAt: true,
      extended: true,
    },
    take: 200,
  });

  for (const session of sessions) {
    const remaining = remainingSeconds(session.endsAt.toISOString());
    const participantIds = [session.requesterId, session.helperId];

    emitToSessionAndUsers(session.id, participantIds, 'session:timer_sync', {
      sessionId: session.id,
      endsAt: session.endsAt.toISOString(),
      remainingSeconds: remaining,
      extended: session.extended,
    });

    if (remaining <= 0) {
      await closeExpiredSession(session.id, session.requesterId, session.helperId);
      continue;
    }

    if (remaining <= TIMER_WARNING_SECONDS && !warnedSessions.has(session.id)) {
      warnedSessions.add(session.id);
      emitToSessionAndUsers(session.id, participantIds, 'session:warning', {
        sessionId: session.id,
        remainingSeconds: remaining,
      });
    }
  }
}

async function closeExpiredSession(
  sessionId: string,
  requesterId: string,
  helperId: string,
): Promise<void> {
  const session = await prisma.helpSession.findUnique({
    where: { id: sessionId },
    select: { id: true, status: true, sosId: true },
  });
  if (!session || session.status !== 'ACTIVE') return;

  await prisma.$transaction([
    prisma.helpSession.update({
      where: { id: sessionId },
      data: {
        status: 'CLOSED',
        endedAt: new Date(),
        resolved: false,
        extensionRequestedBy: null,
      },
    }),
    prisma.sosRequest.update({
      where: { id: session.sosId },
      data: { status: 'CANCELLED' },
    }),
    prisma.sessionMessage.create({
      data: {
        sessionId,
        senderId: helperId,
        type: 'SYSTEM',
        content: 'Le minuteur est arrivé à zéro. La session est clôturée automatiquement.',
      },
    }),
  ]);

  const closed = await prisma.helpSession.findUnique({
    where: { id: sessionId },
    include: sessionInclude(true),
  });

  if (closed) {
    const dto = serializeSession(closed);
    if (dto.messages && dto.messages.length > 0) {
      const lastMessage = dto.messages[dto.messages.length - 1];
      emitToSessionAndUsers(sessionId, [requesterId, helperId], 'session:message', lastMessage);
    }
    emitToSessionAndUsers(sessionId, [requesterId, helperId], 'session:closed', {
      sessionId,
      session: dto,
    });
  }

  warnedSessions.delete(sessionId);

  await Promise.all(
    [requesterId, helperId].map((userId) =>
      notifyUser({
        userId,
        type: 'SESSION_TIMEOUT',
        title: 'Session terminée',
        body: 'Le minuteur est arrivé à zéro. Republie un SOS si le blocage persiste.',
        data: { sessionId },
        push: false,
      }),
    ),
  );
}

export function startBackgroundJobs(): () => void {
  let running = false;

  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await syncSessionTimers();
      await expireSosRequests();
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('[jobs] erreur', error);
    } finally {
      running = false;
    }
  };

  void tick();
  const interval = setInterval(() => void tick(), 15_000);

  return () => clearInterval(interval);
}

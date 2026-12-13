import type { Prisma } from '@prisma/client';
import { prisma } from '../db';
import { env } from '../env';
import { emitNotification } from '../realtime';
import { serializeNotification } from './serialize';

interface NotifyInput {
  userId: string;
  type: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  push?: boolean;
}

/** Crée une notification persistée, la pousse en temps réel et (option) en push. */
export async function notifyUser(input: NotifyInput) {
  const notification = await prisma.appNotification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      body: input.body,
      data: (input.data ?? undefined) as Prisma.InputJsonValue | undefined,
    },
  });

  const dto = serializeNotification(notification);
  emitNotification(input.userId, dto);

  if (input.push !== false) {
    void sendExpoPush(input.userId, input.title, input.body, input.data);
  }

  return dto;
}

/** Envoi Expo Push (best effort, jamais bloquant). */
export async function sendExpoPush(
  userId: string,
  title: string,
  body: string,
  data?: Record<string, unknown>,
): Promise<void> {
  if (!env.EXPO_PUSH_ENABLED) return;

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { pushToken: true, dnd: true },
    });
    if (!user?.pushToken || user.dnd) return;
    if (!user.pushToken.startsWith('ExponentPushToken[')) return;

    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: user.pushToken,
        title,
        body,
        data: data ?? {},
        sound: 'default',
        priority: 'high',
      }),
    });
  } catch (error) {
    // eslint-disable-next-line no-console
    console.warn('[push] envoi impossible', error);
  }
}

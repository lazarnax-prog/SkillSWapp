import type { Server } from 'socket.io';
import type {
  ClientToServerEvents,
  NotificationDto,
  PresenceUpdatePayload,
  ServerToClientEvents,
} from '@skillswap/shared';

export type SkillSwapServer = Server<ClientToServerEvents, ServerToClientEvents>;

let io: SkillSwapServer | null = null;
const connections = new Map<string, Set<string>>();

export function setIo(server: SkillSwapServer): void {
  io = server;
}

export function getIo(): SkillSwapServer | null {
  return io;
}

export const userRoom = (userId: string) => `user:${userId}`;
export const sessionRoom = (sessionId: string) => `session:${sessionId}`;

export function registerSocket(userId: string, socketId: string): void {
  const sockets = connections.get(userId) ?? new Set<string>();
  sockets.add(socketId);
  connections.set(userId, sockets);
}

/** Retourne true si c'était la dernière connexion de l'utilisateur. */
export function unregisterSocket(userId: string, socketId: string): boolean {
  const sockets = connections.get(userId);
  if (!sockets) return true;
  sockets.delete(socketId);
  if (sockets.size === 0) {
    connections.delete(userId);
    return true;
  }
  return false;
}

export function isUserOnline(userId: string): boolean {
  return (connections.get(userId)?.size ?? 0) > 0;
}

export function onlineCount(): number {
  return connections.size;
}

function emitTo(target: unknown, event: string, args: unknown[]): void {
  try {
    (target as { emit: (event: string, ...args: unknown[]) => boolean }).emit(event, ...args);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error(`[socket] émission ${event} impossible`, error);
  }
}

export function emitToUser<E extends keyof ServerToClientEvents>(
  userId: string,
  event: E,
  ...args: Parameters<ServerToClientEvents[E]>
): void {
  if (!io) return;
  emitTo(io.to(userRoom(userId)), event as string, args);
}

export function emitToUsers<E extends keyof ServerToClientEvents>(
  userIds: string[],
  event: E,
  ...args: Parameters<ServerToClientEvents[E]>
): void {
  if (!io || userIds.length === 0) return;
  let target = io.to(userRoom(userIds[0]));
  for (const userId of userIds.slice(1)) target = target.to(userRoom(userId));
  emitTo(target, event as string, args);
}

export function emitToSession<E extends keyof ServerToClientEvents>(
  sessionId: string,
  event: E,
  ...args: Parameters<ServerToClientEvents[E]>
): void {
  if (!io) return;
  emitTo(io.to(sessionRoom(sessionId)), event as string, args);
}

export function emitToSessionAndUsers<E extends keyof ServerToClientEvents>(
  sessionId: string,
  userIds: string[],
  event: E,
  ...args: Parameters<ServerToClientEvents[E]>
): void {
  if (!io) return;
  let target = io.to(sessionRoom(sessionId));
  for (const userId of userIds) target = target.to(userRoom(userId));
  emitTo(target, event as string, args);
}

export function emitToAll<E extends keyof ServerToClientEvents>(
  event: E,
  ...args: Parameters<ServerToClientEvents[E]>
): void {
  if (!io) return;
  emitTo(io, event as string, args);
}

export function broadcastPresence(payload: PresenceUpdatePayload): void {
  emitToAll('presence:update', payload);
}

export function emitNotification(userId: string, notification: NotificationDto): void {
  emitToUser(userId, 'notification:new', notification);
}

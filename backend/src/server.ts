import { Server } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '@skillswap/shared';
import { buildApp } from './app';
import { env } from './env';
import { prisma } from './db';
import { startBackgroundJobs } from './jobs';
import { setIo } from './realtime';
import { attachSocket } from './socket';

async function main(): Promise<void> {
  const app = await buildApp();

  const io = new Server<ClientToServerEvents, ServerToClientEvents>(app.server, {
    path: '/socket.io',
    cors: {
      origin: env.corsOrigins,
      credentials: true,
    },
    pingTimeout: 25_000,
  });

  setIo(io);
  attachSocket(io);

  const stopJobs = startBackgroundJobs();

  await app.listen({ port: env.PORT, host: env.HOST });

  app.log.info(`⚡ SkillSwap API prête sur ${env.PUBLIC_URL} (Socket.io actif)`);

  const shutdown = async (signal: string) => {
    app.log.info(`${signal} reçu, arrêt en cours…`);
    stopJobs();
    io.close();
    await app.close();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch(async (error) => {
  // eslint-disable-next-line no-console
  console.error('Impossible de démarrer l’API SkillSwap :', error);
  await prisma.$disconnect();
  process.exit(1);
});

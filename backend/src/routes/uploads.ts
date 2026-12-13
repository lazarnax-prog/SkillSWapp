import { createWriteStream } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import type { FastifyPluginAsync } from 'fastify';
import { env } from '../env';
import { badRequest } from '../lib/errors';

const allowedTypes: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const uploadsRoutes: FastifyPluginAsync = async (app) => {
  await mkdir(env.uploadDirAbs, { recursive: true });

  app.post('/uploads', { preHandler: [app.authenticate] }, async (request, reply) => {
    const file = await request.file({ limits: { fileSize: 5 * 1024 * 1024 } });
    if (!file) throw badRequest('Aucun fichier reçu.', 'FILE_MISSING');

    const extension = allowedTypes[file.mimetype];
    if (!extension) {
      throw badRequest('Format non supporté. Utilise PNG, JPEG, WEBP ou GIF.', 'FILE_TYPE');
    }

    const filename = `${randomUUID()}.${extension}`;
    const destination = path.join(env.uploadDirAbs, filename);

    try {
      await pipeline(file.file, createWriteStream(destination));
    } catch {
      throw badRequest('Fichier trop volumineux ou illisible.', 'FILE_UPLOAD_FAILED');
    }

    if (file.file.truncated) {
      throw badRequest('Fichier trop volumineux (5 Mo maximum).', 'FILE_TOO_LARGE');
    }

    return reply.status(201).send({
      url: `${env.PUBLIC_URL}/uploads/${filename}`,
      filename,
      mimeType: file.mimetype,
      size: file.file.bytesRead,
    });
  });
};

export default uploadsRoutes;

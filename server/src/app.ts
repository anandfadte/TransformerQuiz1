import cors from 'cors';
import express, { Express } from 'express';
import helmet from 'helmet';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { Server as SocketIOServer } from 'socket.io';
import { config } from './config.js';
import { getDb } from './db/database.js';
import { seedDatabase } from './db/seed.js';
import { QuizSessionManager } from './engine/quizSessionManager.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createPracticeRouter } from './routes/practiceRoutes.js';
import { createQuestionRouter } from './routes/questionRoutes.js';
import { createSessionRouter } from './routes/sessionRoutes.js';
import { attachSocketHandlers } from './socket/socketHandler.js';

export interface AppBundle {
  app: Express;
  httpServer: http.Server;
  io: SocketIOServer;
  db: DatabaseSync;
  manager: QuizSessionManager;
}

export function createAppBundle(customDb?: DatabaseSync): AppBundle {
  const db = customDb ?? getDb();
  seedDatabase(db);

  const app = express();
  const httpServer = http.createServer(app);

  const allowedOrigins = config.clientOrigin.split(',').map((o) => o.trim());

  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: config.nodeEnv === 'production' ? allowedOrigins : true,
      methods: ['GET', 'POST'],
      credentials: true,
    },
    pingTimeout: 20000,
    pingInterval: 10000,
  });

  app.use(
    helmet({
      contentSecurityPolicy: false,
    })
  );
  app.use(
    cors({
      origin: config.nodeEnv === 'production' ? allowedOrigins : true,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  const manager = new QuizSessionManager(db);
  attachSocketHandlers(io, db, manager);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'transformer-quest-server', timestamp: Date.now() });
  });

  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/questions', createQuestionRouter(db));
  app.use('/api/sessions', createSessionRouter(db, manager));
  app.use('/api/practice', createPracticeRouter(db));

  // In production, serve built React client if present
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const clientDistPath = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
        return next();
      }
      res.sendFile(path.join(clientDistPath, 'index.html'));
    });
  }

  return { app, httpServer, io, db, manager };
}

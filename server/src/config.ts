import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnvPath = path.resolve(__dirname, '../../.env');
dotenv.config({ path: rootEnvPath });
dotenv.config();

export const config = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  databasePath: path.resolve(
    __dirname,
    '../',
    process.env.DATABASE_PATH || './data/transformer_quest.db'
  ),
  jwtSecret: process.env.JWT_SECRET || 'dev-transformer-quest-secret-key-2026',
  defaultHostUsername: process.env.DEFAULT_HOST_USERNAME || 'professor',
  defaultHostPassword: process.env.DEFAULT_HOST_PASSWORD || 'transformer-quest-admin',
  publicAppUrl: (process.env.PUBLIC_APP_URL || 'http://localhost:5173').replace(/\/$/, ''),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  pinRateLimitWindowMs: Number(process.env.PIN_RATE_LIMIT_WINDOW_MS || 60_000),
  pinRateLimitMaxAttempts: Number(process.env.PIN_RATE_LIMIT_MAX_ATTEMPTS || 25),
};

import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { AuthenticatedRequest, requireHostAuth, signHostToken } from '../middleware/auth.js';

const loginSchema = z.object({
  username: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(128),
});

export function createAuthRouter(db: DatabaseSync): Router {
  const router = Router();

  router.post('/login', (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid login credentials format' });
      return;
    }

    const { username, password } = parsed.data;
    const host = db
      .prepare('SELECT id, username, password_hash, display_name FROM hosts WHERE username = ?')
      .get(username) as
      | { id: number; username: string; password_hash: string; display_name: string }
      | undefined;

    if (!host || !bcrypt.compareSync(password, host.password_hash)) {
      res.status(401).json({ error: 'Invalid username or password' });
      return;
    }

    const token = signHostToken({
      hostId: host.id,
      username: host.username,
      displayName: host.display_name,
      role: 'host',
    });

    res.json({
      token,
      host: {
        id: host.id,
        username: host.username,
        displayName: host.display_name,
      },
    });
  });

  router.get('/me', requireHostAuth, (req: AuthenticatedRequest, res) => {
    res.json({ host: req.hostUser });
  });

  return router;
}

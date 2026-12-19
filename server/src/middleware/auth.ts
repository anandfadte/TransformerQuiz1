import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';

export interface HostTokenPayload {
  hostId: number;
  username: string;
  displayName: string;
  role: 'host';
}

export interface AuthenticatedRequest extends Request {
  hostUser?: HostTokenPayload;
}

export function signHostToken(payload: HostTokenPayload): string {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: '12h' });
}

export function verifyHostToken(token: string): HostTokenPayload {
  const decoded = jwt.verify(token, config.jwtSecret) as HostTokenPayload;
  if (!decoded || decoded.role !== 'host') {
    throw new Error('Invalid host token');
  }
  return decoded;
}

export function requireHostAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Host authentication required' });
    return;
  }

  const token = authHeader.slice(7).trim();
  try {
    req.hostUser = verifyHostToken(token);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired host session token' });
  }
}

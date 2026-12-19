import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

/**
 * Generates a unique 6-digit numeric PIN (100000-999999) not currently in use by any session.
 */
export function generateUniquePin(db: DatabaseSync): string {
  const checkStmt = db.prepare('SELECT id FROM quiz_sessions WHERE pin_code = ?');
  for (let attempt = 0; attempt < 50; attempt++) {
    const num = crypto.randomInt(100000, 1000000);
    const pin = String(num);
    const existing = checkStmt.get(pin);
    if (!existing) {
      return pin;
    }
  }
  throw new Error('Unable to generate a unique 6-digit game PIN');
}

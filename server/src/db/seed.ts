import bcrypt from 'bcryptjs';
import { DatabaseSync } from 'node:sqlite';
import { config } from '../config.js';
import { getDb } from './database.js';
import { SEED_QUESTIONS } from './seedData.js';

export function seedDatabase(db: DatabaseSync = getDb()): {
  hostCreated: boolean;
  questionsInserted: number;
} {
  let hostCreated = false;
  let questionsInserted = 0;

  const existingHost = db
    .prepare('SELECT id FROM hosts WHERE username = ?')
    .get(config.defaultHostUsername) as { id: number } | undefined;

  if (!existingHost) {
    const hash = bcrypt.hashSync(config.defaultHostPassword, 10);
    db.prepare('INSERT INTO hosts (username, password_hash, display_name) VALUES (?, ?, ?)').run(
      config.defaultHostUsername,
      hash,
      'Professor Admin'
    );
    hostCreated = true;
  }

  const findQuestion = db.prepare('SELECT id FROM questions WHERE question_code = ?');
  const insertQuestion = db.prepare(`
    INSERT INTO questions (
      question_code, question_type, activity_type, topic, difficulty,
      question_text, explanation, default_timer_seconds, visual_type,
      activity_config_json, is_custom
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
  `);
  const insertOption = db.prepare(`
    INSERT INTO question_options (question_id, option_key, option_text, is_correct, display_order)
    VALUES (?, ?, ?, ?, ?)
  `);

  db.exec('BEGIN;');
  try {
    for (const q of SEED_QUESTIONS) {
      const exists = findQuestion.get(q.code) as { id: number } | undefined;
      if (exists) continue;

      const res = insertQuestion.run(
        q.code,
        q.questionType,
        q.activityType,
        q.topic,
        q.difficulty,
        q.questionText,
        q.explanation,
        q.defaultTimerSeconds,
        q.visualType,
        q.activityConfig ? JSON.stringify(q.activityConfig) : null
      );
      const questionId = Number(res.lastInsertRowid);

      q.options.forEach((opt, idx) => {
        insertOption.run(questionId, opt.key, opt.text, opt.isCorrect ? 1 : 0, idx);
      });
      questionsInserted++;
    }
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  return { hostCreated, questionsInserted };
}

// Run directly when invoked as `tsx src/db/seed.ts`
const isMain = process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');
if (isMain) {
  const result = seedDatabase();
  console.log(
    `[Seed] Host created: ${result.hostCreated}, Questions inserted: ${result.questionsInserted}`
  );
}

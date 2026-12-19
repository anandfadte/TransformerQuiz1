import { Router } from 'express';
import { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { requireHostAuth } from '../middleware/auth.js';

const questionOptionSchema = z.object({
  optionKey: z.enum(['A', 'B', 'C', 'D']),
  optionText: z.string().trim().min(1).max(300),
  isCorrect: z.boolean(),
});

const createQuestionSchema = z.object({
  questionType: z.enum(['mcq', 'activity']).default('mcq'),
  activityType: z.string().trim().nullable().optional(),
  topic: z.string().trim().min(2).max(100),
  difficulty: z.enum(['Easy', 'Beginner to Intermediate', 'Intermediate']),
  questionText: z.string().trim().min(5).max(800),
  explanation: z.string().trim().min(5).max(1000),
  defaultTimerSeconds: z.number().int().min(5).max(300).default(30),
  visualType: z.string().trim().nullable().optional(),
  options: z.array(questionOptionSchema).length(4),
});

export function createQuestionRouter(db: DatabaseSync): Router {
  const router = Router();

  // Host-only full question bank (includes answers for management & session selection)
  router.get('/', requireHostAuth, (req, res) => {
    const topic = typeof req.query.topic === 'string' ? req.query.topic : undefined;
    const difficulty = typeof req.query.difficulty === 'string' ? req.query.difficulty : undefined;

    let sql = 'SELECT * FROM questions WHERE 1=1';
    const params: string[] = [];
    if (topic) {
      sql += ' AND topic = ?';
      params.push(topic);
    }
    if (difficulty) {
      sql += ' AND difficulty = ?';
      params.push(difficulty);
    }
    sql += ' ORDER BY id ASC';

    const questions = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    const optStmt = db.prepare(
      'SELECT option_key as optionKey, option_text as optionText, is_correct as isCorrect FROM question_options WHERE question_id = ? ORDER BY display_order ASC'
    );

    const enriched = questions.map((q) => {
      const options = optStmt.all(q.id as number) as Array<{
        optionKey: string;
        optionText: string;
        isCorrect: number;
      }>;
      return {
        id: q.id,
        questionCode: q.question_code,
        questionType: q.question_type,
        activityType: q.activity_type,
        topic: q.topic,
        difficulty: q.difficulty,
        questionText: q.question_text,
        explanation: q.explanation,
        defaultTimerSeconds: q.default_timer_seconds,
        visualType: q.visual_type,
        activityConfig: q.activity_config_json
          ? JSON.parse(q.activity_config_json as string)
          : null,
        isCustom: q.is_custom === 1,
        options: options.map((o) => ({
          optionKey: o.optionKey,
          optionText: o.optionText,
          isCorrect: o.isCorrect === 1,
        })),
      };
    });

    res.json({ questions: enriched });
  });

  router.post('/', requireHostAuth, (req, res) => {
    const parsed = createQuestionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid question payload', details: parsed.error.flatten() });
      return;
    }

    const data = parsed.data;
    const correctCount = data.options.filter((o) => o.isCorrect).length;
    if (correctCount !== 1) {
      res.status(400).json({ error: 'Exactly one option must be marked as correct' });
      return;
    }

    const code = `CUSTOM-${Date.now().toString().slice(-6)}`;

    db.exec('BEGIN;');
    try {
      const result = db
        .prepare(
          `INSERT INTO questions (
            question_code, question_type, activity_type, topic, difficulty,
            question_text, explanation, default_timer_seconds, visual_type, is_custom
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
        )
        .run(
          code,
          data.questionType,
          data.activityType ?? null,
          data.topic,
          data.difficulty,
          data.questionText,
          data.explanation,
          data.defaultTimerSeconds,
          data.visualType ?? null
        );

      const qId = Number(result.lastInsertRowid);
      const insertOpt = db.prepare(
        'INSERT INTO question_options (question_id, option_key, option_text, is_correct, display_order) VALUES (?, ?, ?, ?, ?)'
      );
      data.options.forEach((o, idx) => {
        insertOpt.run(qId, o.optionKey, o.optionText, o.isCorrect ? 1 : 0, idx);
      });

      db.exec('COMMIT;');
      res.status(201).json({ id: qId, questionCode: code });
    } catch (err) {
      db.exec('ROLLBACK;');
      res.status(500).json({ error: (err as Error).message });
    }
  });

  router.put('/:id', requireHostAuth, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid question ID' });
      return;
    }

    const parsed = createQuestionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid question payload', details: parsed.error.flatten() });
      return;
    }

    const data = parsed.data;
    if (data.options.filter((o) => o.isCorrect).length !== 1) {
      res.status(400).json({ error: 'Exactly one option must be marked as correct' });
      return;
    }

    const existing = db.prepare('SELECT id FROM questions WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Question not found' });
      return;
    }

    db.exec('BEGIN;');
    try {
      db.prepare(
        `UPDATE questions
         SET topic = ?, difficulty = ?, question_text = ?, explanation = ?,
             default_timer_seconds = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(
        data.topic,
        data.difficulty,
        data.questionText,
        data.explanation,
        data.defaultTimerSeconds,
        id
      );

      db.prepare('DELETE FROM question_options WHERE question_id = ?').run(id);
      const insertOpt = db.prepare(
        'INSERT INTO question_options (question_id, option_key, option_text, is_correct, display_order) VALUES (?, ?, ?, ?, ?)'
      );
      data.options.forEach((o, idx) => {
        insertOpt.run(id, o.optionKey, o.optionText, o.isCorrect ? 1 : 0, idx);
      });

      db.exec('COMMIT;');
      res.json({ updated: true, id });
    } catch (err) {
      db.exec('ROLLBACK;');
      res.status(500).json({ error: (err as Error).message });
    }
  });

  router.delete('/:id', requireHostAuth, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid question ID' });
      return;
    }

    const used = db
      .prepare('SELECT id FROM session_questions WHERE question_id = ? LIMIT 1')
      .get(id);
    if (used) {
      res.status(409).json({
        error: 'Cannot delete a question that is referenced by an existing quiz session. Delete the completed session first.',
      });
      return;
    }

    const info = db.prepare('DELETE FROM questions WHERE id = ?').run(id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Question not found' });
      return;
    }
    res.json({ deleted: true, id });
  });

  return router;
}

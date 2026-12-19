import { Router } from 'express';
import { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';

const verifyPracticeSchema = z.object({
  questionId: z.number().int().positive(),
  selectedOptionKey: z.enum(['A', 'B', 'C', 'D']).optional(),
  activityPayload: z.record(z.unknown()).optional(),
});

export function createPracticeRouter(db: DatabaseSync): Router {
  const router = Router();

  // Public practice questions WITHOUT revealing correct answers upfront
  router.get('/questions', (req, res) => {
    const topic = typeof req.query.topic === 'string' && req.query.topic !== 'ALL' ? req.query.topic : undefined;
    const difficulty =
      typeof req.query.difficulty === 'string' && req.query.difficulty !== 'ALL'
        ? req.query.difficulty
        : undefined;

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

    const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    const optStmt = db.prepare(
      'SELECT option_key as optionKey, option_text as optionText FROM question_options WHERE question_id = ? ORDER BY display_order ASC'
    );

    const questions = rows.map((q) => ({
      id: q.id,
      questionCode: q.question_code,
      questionType: q.question_type,
      activityType: q.activity_type,
      topic: q.topic,
      difficulty: q.difficulty,
      questionText: q.question_text,
      defaultTimerSeconds: q.default_timer_seconds,
      visualType: q.visual_type,
      activityConfig: q.activity_config_json
        ? JSON.parse(q.activity_config_json as string)
        : null,
      options: optStmt.all(q.id as number),
    }));

    const topics = db
      .prepare('SELECT DISTINCT topic FROM questions ORDER BY topic ASC')
      .all() as Array<{ topic: string }>;

    res.json({
      questions,
      topics: topics.map((t) => t.topic),
    });
  });

  // Check practice answer & return conceptual explanation
  router.post('/verify', (req, res) => {
    const parsed = verifyPracticeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid practice answer payload' });
      return;
    }

    const q = db
      .prepare('SELECT * FROM questions WHERE id = ?')
      .get(parsed.data.questionId) as Record<string, unknown> | undefined;

    if (!q) {
      res.status(404).json({ error: 'Question not found' });
      return;
    }

    const correctOpt = db
      .prepare(
        'SELECT option_key as optionKey, option_text as optionText FROM question_options WHERE question_id = ? AND is_correct = 1'
      )
      .get(parsed.data.questionId) as { optionKey: 'A' | 'B' | 'C' | 'D'; optionText: string };

    let isCorrect = false;
    if (q.question_type === 'activity' && parsed.data.activityPayload) {
      const payload = parsed.data.activityPayload;
      const activityType = q.activity_type as string;
      if (activityType === 'attention-click' || activityType === 'attention-weight-bar') {
        isCorrect = String(payload.selectedToken || '').toLowerCase() === 'cat';
      } else if (activityType === 'order-components') {
        const order = Array.isArray(payload.order) ? payload.order.map(String) : [];
        const expected = [
          'Token Embedding and Positional Information',
          'Self-Attention',
          'Feed-Forward Network',
          'Output Representation',
        ];
        isCorrect = order.length === 4 && order.every((v, i) => v === expected[i]);
      } else if (activityType === 'qkv-match') {
        const m = (payload.matches || {}) as Record<string, string>;
        isCorrect =
          m.Query === 'Information you are searching for' &&
          m.Key === 'Catalogue information used to identify relevant books' &&
          m.Value === 'Actual information contained in the books';
      } else if (activityType === 'architecture-match') {
        const m = (payload.matches || {}) as Record<string, string>;
        isCorrect =
          m.BERT === 'Encoder-only Transformer' &&
          m.GPT === 'Decoder-only Transformer' &&
          m.T5 === 'Encoder-decoder Transformer';
      }
    } else if (parsed.data.selectedOptionKey) {
      isCorrect = parsed.data.selectedOptionKey === correctOpt.optionKey;
    }

    res.json({
      isCorrect,
      correctOptionKey: correctOpt.optionKey,
      correctOptionText: correctOpt.optionText,
      explanation: q.explanation,
      visualType: q.visual_type,
      activityConfig: q.activity_config_json
        ? JSON.parse(q.activity_config_json as string)
        : null,
    });
  });

  return router;
}

import { SEED_QUESTIONS } from '../data/seedQuestions';

export interface StaticPracticeQuestion {
  id: number;
  questionCode: string;
  questionType: 'mcq' | 'activity';
  activityType: string | null;
  topic: string;
  difficulty: string;
  questionText: string;
  defaultTimerSeconds: number;
  visualType: string | null;
  activityConfig: Record<string, unknown> | null;
  options: Array<{ optionKey: 'A' | 'B' | 'C' | 'D'; optionText: string }>;
}

export interface StaticVerifyResponse {
  isCorrect: boolean;
  correctOptionKey: 'A' | 'B' | 'C' | 'D';
  correctOptionText: string;
  explanation: string;
  visualType: string | null;
  activityConfig: Record<string, unknown> | null;
}

export function getStaticPracticeQuestions(
  topic?: string,
  difficulty?: string
): { questions: StaticPracticeQuestion[]; topics: string[] } {
  const allTopics = Array.from(new Set(SEED_QUESTIONS.map((q) => q.topic))).sort((a, b) =>
    a.localeCompare(b)
  );

  const indexed = SEED_QUESTIONS.map((q, idx) => ({
    raw: q,
    id: idx + 1,
  }));

  const filtered = indexed.filter(({ raw }) => {
    if (topic && topic !== 'ALL' && raw.topic !== topic) return false;
    if (difficulty && difficulty !== 'ALL' && raw.difficulty !== difficulty) return false;
    return true;
  });

  const questions: StaticPracticeQuestion[] = filtered.map(({ raw, id }) => ({
    id,
    questionCode: raw.code,
    questionType: raw.questionType,
    activityType: raw.activityType,
    topic: raw.topic,
    difficulty: raw.difficulty,
    questionText: raw.questionText,
    defaultTimerSeconds: raw.defaultTimerSeconds,
    visualType: raw.visualType,
    activityConfig: raw.activityConfig,
    options: raw.options.map((o) => ({
      optionKey: o.key,
      optionText: o.text,
    })),
  }));

  return { questions, topics: allTopics };
}

export function verifyStaticPracticeAnswer(payload: {
  questionId: number;
  selectedOptionKey?: 'A' | 'B' | 'C' | 'D';
  activityPayload?: Record<string, unknown>;
}): StaticVerifyResponse {
  const raw = SEED_QUESTIONS[payload.questionId - 1];
  if (!raw) {
    throw new Error('Question not found');
  }

  const correctOpt = raw.options.find((o) => o.isCorrect) ?? raw.options[0];
  let isCorrect = false;

  if (raw.questionType === 'activity' && payload.activityPayload) {
    const actPayload = payload.activityPayload;
    const activityType = raw.activityType;
    if (activityType === 'attention-click' || activityType === 'attention-weight-bar') {
      isCorrect = String(actPayload.selectedToken || '').toLowerCase() === 'cat';
    } else if (activityType === 'order-components') {
      const order = Array.isArray(actPayload.order) ? actPayload.order.map(String) : [];
      const expected = [
        'Token Embedding and Positional Information',
        'Self-Attention',
        'Feed-Forward Network',
        'Output Representation',
      ];
      isCorrect = order.length === 4 && order.every((v, i) => v === expected[i]);
    } else if (activityType === 'qkv-match') {
      const m = (actPayload.matches || {}) as Record<string, string>;
      isCorrect =
        m.Query === 'Information you are searching for' &&
        m.Key === 'Catalogue information used to identify relevant books' &&
        m.Value === 'Actual information contained in the books';
    } else if (activityType === 'architecture-match') {
      const m = (actPayload.matches || {}) as Record<string, string>;
      isCorrect =
        m.BERT === 'Encoder-only Transformer' &&
        m.GPT === 'Decoder-only Transformer' &&
        m.T5 === 'Encoder-decoder Transformer';
    }
  } else if (payload.selectedOptionKey) {
    isCorrect = payload.selectedOptionKey === correctOpt.key;
  }

  return {
    isCorrect,
    correctOptionKey: correctOpt.key,
    correctOptionText: correctOpt.text,
    explanation: raw.explanation,
    visualType: raw.visualType,
    activityConfig: raw.activityConfig,
  };
}

import { SessionStatus } from '../types/quiz.js';

const VALID_TRANSITIONS: Record<SessionStatus, SessionStatus[]> = {
  CREATED: ['LOBBY', 'COMPLETED'],
  LOBBY: ['QUESTION_ACTIVE', 'COMPLETED'],
  QUESTION_ACTIVE: ['PAUSED', 'QUESTION_CLOSED', 'COMPLETED'],
  PAUSED: ['QUESTION_ACTIVE', 'QUESTION_CLOSED', 'COMPLETED'],
  QUESTION_CLOSED: ['ANSWER_REVEAL', 'COMPLETED'],
  ANSWER_REVEAL: ['LEADERBOARD', 'QUESTION_ACTIVE', 'COMPLETED'],
  LEADERBOARD: ['QUESTION_ACTIVE', 'COMPLETED'],
  COMPLETED: [],
};

export function canTransition(from: SessionStatus, to: SessionStatus): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertValidTransition(from: SessionStatus, to: SessionStatus): void {
  if (!canTransition(from, to)) {
    throw new Error(`Invalid session state transition from ${from} to ${to}`);
  }
}

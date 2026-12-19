export type SessionStatus =
  | 'CREATED'
  | 'LOBBY'
  | 'QUESTION_ACTIVE'
  | 'PAUSED'
  | 'QUESTION_CLOSED'
  | 'ANSWER_REVEAL'
  | 'LEADERBOARD'
  | 'COMPLETED';

export type DifficultyLevel = 'Easy' | 'Beginner to Intermediate' | 'Intermediate';

export interface ShuffledOption {
  displayKey: 'A' | 'B' | 'C' | 'D';
  originalKey?: 'A' | 'B' | 'C' | 'D';
  text: string;
}

export interface SessionSettings {
  randomizeQuestions: boolean;
  randomizeOptions: boolean;
  enableSpeedBonus: boolean;
  enableStreakBonus: boolean;
  enableLeaderboard: boolean;
  enableExplanations: boolean;
  defaultTimerOverride: number | null;
}

export interface SessionQuestionView {
  sessionQuestionId: number;
  orderIndex: number;
  totalQuestions: number;
  questionId: number;
  questionCode: string;
  questionType: 'mcq' | 'activity';
  activityType: string | null;
  topic: string;
  difficulty: string;
  questionText: string;
  timerSeconds: number;
  visualType: string | null;
  activityConfig: Record<string, unknown> | null;
  options: ShuffledOption[];
}

export interface LeaderboardEntry {
  studentId: string;
  studentName: string;
  totalScore: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  accuracyPercentage: number;
  currentStreak: number;
  longestStreak: number;
  averageResponseTime: number;
  cumulativeCorrectTime: number;
  rank: number;
  previousRank: number;
  rankMovement: number;
  isConnected: boolean;
}

export interface BadgeAward {
  badgeCode: string;
  badgeName: string;
  badgeDescription: string;
}

export interface StudentFeedback {
  responseStatus: 'CORRECT' | 'INCORRECT' | 'UNANSWERED';
  isCorrect: boolean;
  basePoints?: number;
  speedBonus?: number;
  streakBonus?: number;
  totalPointsEarned: number;
  responseTimeSeconds: number;
  totalScore: number;
  accuracyPercentage: number;
  currentStreak: number;
  rank: number;
  rankMovement?: number;
}

export interface RevealPayload {
  status: SessionStatus;
  questionIndex: number;
  questionCode: string;
  correctDisplayKey: 'A' | 'B' | 'C' | 'D';
  correctOriginalKey?: 'A' | 'B' | 'C' | 'D';
  correctOptionText: string;
  explanation: string | null;
  visualType: string | null;
  activityConfig: Record<string, unknown> | null;
  distribution: Record<'A' | 'B' | 'C' | 'D', number>;
  unansweredCount: number;
  correctCount: number;
  totalParticipants: number;
  classroomAccuracy: number;
  studentFeedback?: StudentFeedback;
}

export interface HostQuestionRecord {
  id: number;
  questionCode: string;
  questionType: 'mcq' | 'activity';
  activityType: string | null;
  topic: string;
  difficulty: DifficultyLevel;
  questionText: string;
  explanation: string;
  defaultTimerSeconds: number;
  visualType: string | null;
  activityConfig: Record<string, unknown> | null;
  isCustom: boolean;
  options: Array<{
    optionKey: 'A' | 'B' | 'C' | 'D';
    optionText: string;
    isCorrect: boolean;
  }>;
}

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

export interface SessionSettings {
  randomizeQuestions: boolean;
  randomizeOptions: boolean;
  enableSpeedBonus: boolean;
  enableStreakBonus: boolean;
  enableLeaderboard: boolean;
  enableExplanations: boolean;
  defaultTimerOverride: number | null;
}

export interface ShuffledOption {
  displayKey: 'A' | 'B' | 'C' | 'D';
  originalKey: 'A' | 'B' | 'C' | 'D';
  text: string;
}

export interface QuestionOptionRecord {
  id: number;
  question_id: number;
  option_key: 'A' | 'B' | 'C' | 'D';
  option_text: string;
  is_correct: number;
  display_order: number;
}

export interface QuestionRecord {
  id: number;
  question_code: string;
  question_type: 'mcq' | 'activity';
  activity_type: string | null;
  topic: string;
  difficulty: DifficultyLevel;
  question_text: string;
  explanation: string;
  default_timer_seconds: number;
  visual_type: string | null;
  activity_config_json: string | null;
  is_custom: number;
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

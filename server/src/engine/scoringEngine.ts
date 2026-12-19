import { LeaderboardEntry } from '../types/quiz.js';

export interface ScoreCalculationInput {
  isCorrect: boolean;
  remainingTimeSeconds: number;
  totalQuestionTimeSeconds: number;
  previousStreak: number;
  enableSpeedBonus: boolean;
  enableStreakBonus: boolean;
}

export interface ScoreCalculationResult {
  isCorrect: boolean;
  basePoints: number;
  speedBonus: number;
  streakBonus: number;
  totalPoints: number;
  newStreak: number;
}

/**
 * Computes authoritative question score using:
 * Score = round(500 + 500 * (Remaining Time / Total Question Time))
 * plus milestone streak bonuses (+100 at streak 3, +250 at streak 5).
 */
export function calculateQuestionScore(input: ScoreCalculationInput): ScoreCalculationResult {
  if (!input.isCorrect) {
    return {
      isCorrect: false,
      basePoints: 0,
      speedBonus: 0,
      streakBonus: 0,
      totalPoints: 0,
      newStreak: 0,
    };
  }

  const newStreak = input.previousStreak + 1;
  const totalTime = Math.max(1, input.totalQuestionTimeSeconds);
  const clampedRemaining = Math.max(0, Math.min(totalTime, input.remainingTimeSeconds));

  const basePoints = 500;
  let speedBonus = 0;

  if (input.enableSpeedBonus) {
    const rawScore = 500 + 500 * (clampedRemaining / totalTime);
    const roundedScore = Math.round(rawScore);
    speedBonus = Math.max(0, Math.min(500, roundedScore - basePoints));
  }

  let streakBonus = 0;
  if (input.enableStreakBonus) {
    if (newStreak === 3) {
      streakBonus = 100;
    } else if (newStreak === 5) {
      streakBonus = 250;
    }
  }

  const totalPoints = basePoints + speedBonus + streakBonus;

  return {
    isCorrect: true,
    basePoints,
    speedBonus,
    streakBonus,
    totalPoints,
    newStreak,
  };
}

/**
 * Ranks participants by:
 * 1. Highest total score
 * 2. Highest number of correct answers
 * 3. Lowest cumulative response time for correct answers
 */
export function rankLeaderboardEntries(
  entries: Omit<LeaderboardEntry, 'rank' | 'rankMovement'>[]
): LeaderboardEntry[] {
  const sorted = [...entries].sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
    if (a.cumulativeCorrectTime !== b.cumulativeCorrectTime) {
      return a.cumulativeCorrectTime - b.cumulativeCorrectTime;
    }
    return a.studentName.localeCompare(b.studentName);
  });

  return sorted.map((entry, idx) => {
    const rank = idx + 1;
    const prev = entry.previousRank > 0 ? entry.previousRank : rank;
    return {
      ...entry,
      rank,
      previousRank: prev,
      rankMovement: prev - rank,
    };
  });
}

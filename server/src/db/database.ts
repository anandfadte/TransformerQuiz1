import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';

let dbInstance: DatabaseSync | null = null;

export function createDatabase(dbPath: string = config.databasePath): DatabaseSync {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA synchronous = NORMAL;');
  }

  initializeSchema(db);
  return db;
}

export function getDb(): DatabaseSync {
  if (!dbInstance) {
    dbInstance = createDatabase(config.databasePath);
  }
  return dbInstance;
}

export function setDbForTesting(db: DatabaseSync | null): void {
  dbInstance = db;
}

export function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS hosts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS students (
      id TEXT PRIMARY KEY,
      display_name TEXT NOT NULL,
      reconnect_token TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question_code TEXT NOT NULL UNIQUE,
      question_type TEXT NOT NULL DEFAULT 'mcq' CHECK (question_type IN ('mcq', 'activity')),
      activity_type TEXT,
      topic TEXT NOT NULL,
      difficulty TEXT NOT NULL CHECK (difficulty IN ('Easy', 'Beginner to Intermediate', 'Intermediate')),
      question_text TEXT NOT NULL,
      explanation TEXT NOT NULL,
      default_timer_seconds INTEGER NOT NULL DEFAULT 20 CHECK (default_timer_seconds BETWEEN 5 AND 300),
      visual_type TEXT,
      activity_config_json TEXT,
      is_custom INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS question_options (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question_id INTEGER NOT NULL,
      option_key TEXT NOT NULL CHECK (option_key IN ('A', 'B', 'C', 'D')),
      option_text TEXT NOT NULL,
      is_correct INTEGER NOT NULL DEFAULT 0 CHECK (is_correct IN (0, 1)),
      display_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
      UNIQUE (question_id, option_key)
    );

    CREATE TABLE IF NOT EXISTS quiz_sessions (
      id TEXT PRIMARY KEY,
      host_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      pin_code TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'CREATED' CHECK (
        status IN (
          'CREATED',
          'LOBBY',
          'QUESTION_ACTIVE',
          'PAUSED',
          'QUESTION_CLOSED',
          'ANSWER_REVEAL',
          'LEADERBOARD',
          'COMPLETED'
        )
      ),
      settings_json TEXT NOT NULL,
      current_question_index INTEGER NOT NULL DEFAULT -1,
      question_started_at_ms INTEGER,
      paused_remaining_ms INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      started_at TEXT,
      completed_at TEXT,
      FOREIGN KEY (host_id) REFERENCES hosts(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS session_participants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      student_id TEXT NOT NULL,
      student_name TEXT NOT NULL,
      socket_id TEXT,
      is_connected INTEGER NOT NULL DEFAULT 1 CHECK (is_connected IN (0, 1)),
      joined_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
      current_streak INTEGER NOT NULL DEFAULT 0,
      longest_streak INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (session_id) REFERENCES quiz_sessions(id) ON DELETE CASCADE,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
      UNIQUE (session_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS session_questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      question_id INTEGER NOT NULL,
      order_index INTEGER NOT NULL,
      timer_seconds INTEGER NOT NULL CHECK (timer_seconds BETWEEN 5 AND 300),
      shuffled_options_json TEXT NOT NULL,
      FOREIGN KEY (session_id) REFERENCES quiz_sessions(id) ON DELETE CASCADE,
      FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
      UNIQUE (session_id, order_index)
    );

    CREATE TABLE IF NOT EXISTS student_responses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      session_question_id INTEGER NOT NULL,
      student_id TEXT NOT NULL,
      selected_option_key TEXT,
      activity_payload_json TEXT,
      is_correct INTEGER NOT NULL DEFAULT 0 CHECK (is_correct IN (0, 1)),
      response_status TEXT NOT NULL CHECK (response_status IN ('CORRECT', 'INCORRECT', 'UNANSWERED')),
      response_time_seconds REAL NOT NULL DEFAULT 0,
      base_points INTEGER NOT NULL DEFAULT 0,
      speed_bonus INTEGER NOT NULL DEFAULT 0,
      streak_bonus INTEGER NOT NULL DEFAULT 0,
      total_points INTEGER NOT NULL DEFAULT 0,
      submitted_at_ms INTEGER,
      FOREIGN KEY (session_id) REFERENCES quiz_sessions(id) ON DELETE CASCADE,
      FOREIGN KEY (session_question_id) REFERENCES session_questions(id) ON DELETE CASCADE,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
      UNIQUE (session_question_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS scores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      student_id TEXT NOT NULL,
      total_score INTEGER NOT NULL DEFAULT 0,
      correct_count INTEGER NOT NULL DEFAULT 0,
      incorrect_count INTEGER NOT NULL DEFAULT 0,
      unanswered_count INTEGER NOT NULL DEFAULT 0,
      cumulative_correct_time REAL NOT NULL DEFAULT 0,
      average_response_time REAL NOT NULL DEFAULT 0,
      accuracy_percentage REAL NOT NULL DEFAULT 0,
      current_rank INTEGER NOT NULL DEFAULT 0,
      previous_rank INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (session_id) REFERENCES quiz_sessions(id) ON DELETE CASCADE,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
      UNIQUE (session_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS achievements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      student_id TEXT NOT NULL,
      badge_code TEXT NOT NULL,
      badge_name TEXT NOT NULL,
      badge_description TEXT NOT NULL,
      awarded_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (session_id) REFERENCES quiz_sessions(id) ON DELETE CASCADE,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
      UNIQUE (session_id, student_id, badge_code)
    );

    CREATE TABLE IF NOT EXISTS session_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL UNIQUE,
      summary_json TEXT NOT NULL,
      generated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (session_id) REFERENCES quiz_sessions(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_questions_topic_difficulty ON questions(topic, difficulty);
    CREATE INDEX IF NOT EXISTS idx_sessions_pin ON quiz_sessions(pin_code);
    CREATE INDEX IF NOT EXISTS idx_sessions_status ON quiz_sessions(status);
    CREATE INDEX IF NOT EXISTS idx_participants_session ON session_participants(session_id);
    CREATE INDEX IF NOT EXISTS idx_session_questions_session ON session_questions(session_id, order_index);
    CREATE INDEX IF NOT EXISTS idx_responses_session_student ON student_responses(session_id, student_id);
    CREATE INDEX IF NOT EXISTS idx_responses_sq ON student_responses(session_question_id);
    CREATE INDEX IF NOT EXISTS idx_scores_session_rank ON scores(session_id, total_score DESC);
  `);
}

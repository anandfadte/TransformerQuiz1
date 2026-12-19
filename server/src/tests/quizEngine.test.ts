import { AddressInfo } from 'node:net';
import request from 'supertest';
import { io as ioClient, Socket } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAppBundle } from '../app.js';
import { config } from '../config.js';
import { createDatabase } from '../db/database.js';
import { classifyAccuracyGap, computeSessionAnalytics } from '../engine/analyticsEngine.js';
import { generateDetailedResponsesCsv, generateStudentPerformanceCsv } from '../engine/csvExporter.js';
import { generateUniquePin } from '../engine/pinGenerator.js';
import { calculateQuestionScore, rankLeaderboardEntries } from '../engine/scoringEngine.js';
import { assertValidTransition, canTransition } from '../engine/stateMachine.js';

describe('Scoring, Ranking, State Machine & PIN Engine', () => {
  it('computes exact base, speed bonus, and milestone streak bonuses', () => {
    const r1 = calculateQuestionScore({
      isCorrect: true,
      remainingTimeSeconds: 10,
      totalQuestionTimeSeconds: 20,
      previousStreak: 0,
      enableSpeedBonus: true,
      enableStreakBonus: true,
    });
    expect(r1.basePoints).toBe(500);
    expect(r1.speedBonus).toBe(250);
    expect(r1.streakBonus).toBe(0);
    expect(r1.totalPoints).toBe(750);
    expect(r1.newStreak).toBe(1);

    // 3rd consecutive correct gets +100
    const r3 = calculateQuestionScore({
      isCorrect: true,
      remainingTimeSeconds: 20,
      totalQuestionTimeSeconds: 20,
      previousStreak: 2,
      enableSpeedBonus: true,
      enableStreakBonus: true,
    });
    expect(r3.speedBonus).toBe(500);
    expect(r3.streakBonus).toBe(100);
    expect(r3.totalPoints).toBe(1100);
    expect(r3.newStreak).toBe(3);

    // 4th consecutive gets 0 streak bonus (milestone only)
    const r4 = calculateQuestionScore({
      isCorrect: true,
      remainingTimeSeconds: 0,
      totalQuestionTimeSeconds: 20,
      previousStreak: 3,
      enableSpeedBonus: true,
      enableStreakBonus: true,
    });
    expect(r4.streakBonus).toBe(0);
    expect(r4.totalPoints).toBe(500);

    // 5th consecutive gets +250
    const r5 = calculateQuestionScore({
      isCorrect: true,
      remainingTimeSeconds: 10,
      totalQuestionTimeSeconds: 20,
      previousStreak: 4,
      enableSpeedBonus: false,
      enableStreakBonus: true,
    });
    expect(r5.speedBonus).toBe(0);
    expect(r5.streakBonus).toBe(250);
    expect(r5.totalPoints).toBe(750);

    // Incorrect resets streak
    const wrong = calculateQuestionScore({
      isCorrect: false,
      remainingTimeSeconds: 15,
      totalQuestionTimeSeconds: 20,
      previousStreak: 4,
      enableSpeedBonus: true,
      enableStreakBonus: true,
    });
    expect(wrong.totalPoints).toBe(0);
    expect(wrong.newStreak).toBe(0);
  });

  it('ranks leaderboard by score, then correct count, then lowest cumulative correct time', () => {
    const ranked = rankLeaderboardEntries([
      {
        studentId: 's1',
        studentName: 'SlowCorrect',
        totalScore: 1500,
        correctCount: 2,
        incorrectCount: 0,
        unansweredCount: 0,
        accuracyPercentage: 100,
        currentStreak: 2,
        longestStreak: 2,
        averageResponseTime: 8,
        cumulativeCorrectTime: 16,
        previousRank: 1,
        isConnected: true,
      },
      {
        studentId: 's2',
        studentName: 'FastCorrect',
        totalScore: 1500,
        correctCount: 2,
        incorrectCount: 0,
        unansweredCount: 0,
        accuracyPercentage: 100,
        currentStreak: 2,
        longestStreak: 2,
        averageResponseTime: 3,
        cumulativeCorrectTime: 6,
        previousRank: 2,
        isConnected: true,
      },
      {
        studentId: 's3',
        studentName: 'TopScore',
        totalScore: 2000,
        correctCount: 2,
        incorrectCount: 0,
        unansweredCount: 0,
        accuracyPercentage: 100,
        currentStreak: 2,
        longestStreak: 2,
        averageResponseTime: 2,
        cumulativeCorrectTime: 4,
        previousRank: 3,
        isConnected: true,
      },
    ]);

    expect(ranked.map((r) => r.studentId)).toEqual(['s3', 's2', 's1']);
    expect(ranked[1].rankMovement).toBe(0); // prev 2 -> rank 2
    expect(ranked[0].rankMovement).toBe(2); // prev 3 -> rank 1
  });

  it('enforces valid and invalid session state transitions', () => {
    expect(canTransition('CREATED', 'LOBBY')).toBe(true);
    expect(canTransition('LOBBY', 'QUESTION_ACTIVE')).toBe(true);
    expect(canTransition('QUESTION_ACTIVE', 'PAUSED')).toBe(true);
    expect(canTransition('PAUSED', 'QUESTION_ACTIVE')).toBe(true);
    expect(canTransition('QUESTION_ACTIVE', 'QUESTION_CLOSED')).toBe(true);
    expect(canTransition('QUESTION_CLOSED', 'ANSWER_REVEAL')).toBe(true);
    expect(canTransition('ANSWER_REVEAL', 'LEADERBOARD')).toBe(true);
    expect(canTransition('LEADERBOARD', 'COMPLETED')).toBe(true);

    expect(canTransition('LOBBY', 'ANSWER_REVEAL')).toBe(false);
    expect(canTransition('COMPLETED', 'LOBBY')).toBe(false);
    expect(() => assertValidTransition('COMPLETED', 'QUESTION_ACTIVE')).toThrow();
  });

  it('generates unique 6-digit PINs and classifies learning gaps', () => {
    const db = createDatabase(':memory:');
    const pins = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const pin = generateUniquePin(db);
      expect(pin).toMatch(/^\d{6}$/);
      pins.add(pin);
    }
    expect(pins.size).toBe(20);

    expect(classifyAccuracyGap(25)).toBe('Critical learning gap');
    expect(classifyAccuracyGap(45)).toBe('Requires revision');
    expect(classifyAccuracyGap(70)).toBe('Satisfactory understanding');
    expect(classifyAccuracyGap(90)).toBe('Strong understanding');
    db.close();
  });
});

describe('Full Multiplayer API, Socket.IO, Authorization, Confidentiality & Analytics', () => {
  let bundle: ReturnType<typeof createAppBundle>;
  let baseUrl: string;
  let hostToken: string;

  beforeEach(async () => {
    const db = createDatabase(':memory:');
    bundle = createAppBundle(db);
    await new Promise<void>((resolve) => {
      bundle.httpServer.listen(0, '127.0.0.1', () => {
        const addr = bundle.httpServer.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    const loginRes = await request(bundle.app)
      .post('/api/auth/login')
      .send({ username: config.defaultHostUsername, password: config.defaultHostPassword })
      .expect(200);
    hostToken = loginRes.body.token;
  });

  afterEach(async () => {
    bundle.manager.clearAllTimers();
    bundle.io.close();
    bundle.httpServer.closeAllConnections?.();
    await new Promise<void>((resolve) => bundle.httpServer.close(() => resolve()));
    bundle.db.close();
  });

  it('seeds all 30 MCQs and 5 interactive activities', async () => {
    const qRes = await request(bundle.app)
      .get('/api/questions')
      .set('Authorization', `Bearer ${hostToken}`)
      .expect(200);

    expect(qRes.body.questions.length).toBe(35);
    const practiceRes = await request(bundle.app).get('/api/practice/questions').expect(200);
    expect(practiceRes.body.questions.length).toBe(35);
    // Confidentiality check: practice questions list must NOT expose isCorrect
    expect(practiceRes.body.questions[0].options[0].isCorrect).toBeUndefined();
  });

  it('blocks unauthorized access to host-only APIs and socket actions', async () => {
    await request(bundle.app).get('/api/questions').expect(401);
    await request(bundle.app)
      .post('/api/sessions')
      .send({ title: 'Unauthorized', questionIds: [1], settings: {} })
      .expect(401);
  });

  it('runs complete quiz lifecycle, prevents duplicates, supports reconnection, and exports CSVs', async () => {
    // 1. Create session with 2 questions
    const qRes = await request(bundle.app)
      .get('/api/questions')
      .set('Authorization', `Bearer ${hostToken}`)
      .expect(200);
    const q1 = qRes.body.questions[0];
    const q2 = qRes.body.questions[1];

    const sessionRes = await request(bundle.app)
      .post('/api/sessions')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({
        title: 'Unit Test Session',
        questionIds: [q1.id, q2.id],
        settings: {
          randomizeQuestions: false,
          randomizeOptions: false,
          enableSpeedBonus: true,
          enableStreakBonus: true,
          enableLeaderboard: true,
          enableExplanations: true,
          defaultTimerOverride: 20,
        },
      })
      .expect(201);

    const { sessionId, pinCode } = sessionRes.body;
    expect(pinCode).toMatch(/^\d{6}$/);

    // 2. Register 2 students + verify invalid PIN handling
    await request(bundle.app).get('/api/sessions/pin/000000/verify').expect(404);

    const s1Join = await request(bundle.app)
      .post('/api/sessions/join')
      .send({ pinCode, studentName: 'Alice' })
      .expect(200);
    const s2Join = await request(bundle.app)
      .post('/api/sessions/join')
      .send({ pinCode, studentName: 'Bob' })
      .expect(200);

    // 3. Connect Host + 2 Student sockets (attach connect listeners immediately)
    const connectSocket = (onConnect: (sock: Socket) => void) =>
      new Promise<Socket>((resolve) => {
        const sock = ioClient(baseUrl, { transports: ['websocket'] });
        sock.on('connect', () => {
          onConnect(sock);
          resolve(sock);
        });
      });

    const hostSocket = await connectSocket(() => {});
    await new Promise<void>((resolve) => {
      hostSocket.emit('host:join_session', { sessionId, token: hostToken }, (res: { ok: boolean }) => {
        expect(res.ok).toBe(true);
        resolve();
      });
    });

    const [s1Socket, s2Socket] = await Promise.all([
      connectSocket(() => {}),
      connectSocket(() => {}),
    ]);

    await Promise.all([
      new Promise<void>((resolve) => {
        s1Socket.emit(
          'student:join_session',
          {
            sessionId,
            studentId: s1Join.body.studentId,
            reconnectToken: s1Join.body.reconnectToken,
          },
          (res: { ok: boolean }) => {
            expect(res.ok).toBe(true);
            resolve();
          }
        );
      }),
      new Promise<void>((resolve) => {
        s2Socket.emit(
          'student:join_session',
          {
            sessionId,
            studentId: s2Join.body.studentId,
            reconnectToken: s2Join.body.reconnectToken,
          },
          (res: { ok: boolean }) => {
            expect(res.ok).toBe(true);
            resolve();
          }
        );
      }),
    ]);

    // Student cannot trigger host:start_quiz
    const illegalStart = await new Promise<{ ok: boolean }>((resolve) => {
      s1Socket.emit('host:start_quiz', { sessionId }, resolve);
    });
    expect(illegalStart.ok).toBe(false);

    // 4. Start Quiz & Verify confidentiality (no explanation/isCorrect in question_started)
    const questionStartedPromise = new Promise<Record<string, unknown>>((resolve) => {
      s1Socket.once('quiz:question_started', resolve);
    });
    await new Promise<void>((resolve) => {
      hostSocket.emit('host:start_quiz', { sessionId }, (res: { ok: boolean }) => {
        expect(res.ok).toBe(true);
        resolve();
      });
    });
    const qStartedPayload = await questionStartedPromise;
    const activeQ = qStartedPayload.question as {
      options: Array<{ displayKey: string; isCorrect?: boolean }>;
      explanation?: string;
      endsAtMs?: number;
    };
    expect(activeQ.explanation).toBeUndefined();
    expect(activeQ.options[0].isCorrect).toBeUndefined();
    expect(typeof qStartedPayload.serverNowMs).toBe('number');
    expect(typeof qStartedPayload.endsAtMs).toBe('number');

    // 5. Alice answers correctly (A), Bob answers incorrectly (B)
    const aSubmit = await new Promise<{ ok: boolean }>((resolve) => {
      s1Socket.emit(
        'student:submit_answer',
        { sessionId, studentId: s1Join.body.studentId, selectedOptionKey: 'A' },
        resolve
      );
    });
    expect(aSubmit.ok).toBe(true);

    // Duplicate submission prevented
    const aDup = await new Promise<{ ok: boolean }>((resolve) => {
      s1Socket.emit(
        'student:submit_answer',
        { sessionId, studentId: s1Join.body.studentId, selectedOptionKey: 'A' },
        resolve
      );
    });
    expect(aDup.ok).toBe(false);

    // Bob submits wrong answer -> triggers auto-close since all connected answered
    const closedPromise = new Promise<void>((resolve) => {
      hostSocket.once('quiz:question_closed', () => resolve());
    });
    await new Promise<{ ok: boolean }>((resolve) => {
      s2Socket.emit(
        'student:submit_answer',
        { sessionId, studentId: s2Join.body.studentId, selectedOptionKey: 'B' },
        resolve
      );
    });
    await closedPromise;

    // 6. Reveal Answer -> Student receives feedback
    const revealPromise = new Promise<{ studentFeedback: { isCorrect: boolean; totalScore: number } }>(
      (resolve) => {
        s1Socket.once('quiz:answer_reveal', resolve);
      }
    );
    await new Promise<void>((resolve) => {
      hostSocket.emit('host:reveal_answer', { sessionId }, (res: { ok: boolean }) => {
        expect(res.ok).toBe(true);
        resolve();
      });
    });
    const revealData = await revealPromise;
    expect(revealData.studentFeedback.isCorrect).toBe(true);
    expect(revealData.studentFeedback.totalScore).toBeGreaterThanOrEqual(500);

    // 7. Reconnect Alice and verify state & score restored
    s1Socket.disconnect();
    const s1ReconnectSocket = ioClient(baseUrl, { transports: ['websocket'] });
    const reconnectedState = await new Promise<{
      ok: boolean;
      state: { me: { totalScore: number } };
    }>((resolve) => {
      s1ReconnectSocket.on('connect', () => {
        s1ReconnectSocket.emit(
          'student:join_session',
          {
            sessionId,
            studentId: s1Join.body.studentId,
            reconnectToken: s1Join.body.reconnectToken,
          },
          resolve
        );
      });
    });
    expect(reconnectedState.ok).toBe(true);
    expect(reconnectedState.state.me.totalScore).toBe(revealData.studentFeedback.totalScore);

    // 8. Advance to Q2 & terminate
    await new Promise<void>((resolve) => {
      hostSocket.emit('host:next_question', { sessionId }, (res: { ok: boolean }) => {
        expect(res.ok).toBe(true);
        resolve();
      });
    });
    await new Promise<void>((resolve) => {
      hostSocket.emit('host:terminate_quiz', { sessionId }, (res: { ok: boolean }) => {
        expect(res.ok).toBe(true);
        resolve();
      });
    });

    // 9. Verify Analytics & CSV Exports
    const analytics = computeSessionAnalytics(bundle.db, sessionId);
    expect(analytics.kpis.totalRegisteredParticipants).toBe(2);
    expect(analytics.charts.questionAccuracy.length).toBe(2);
    expect(analytics.charts.studentComparison[0].studentName).toBe('Alice');

    const studentCsv = generateStudentPerformanceCsv(bundle.db, sessionId);
    expect(studentCsv).toContain('Session_ID,Student_ID,Student_Name');
    expect(studentCsv).toContain('Alice');

    const detailCsv = generateDetailedResponsesCsv(bundle.db, sessionId);
    expect(detailCsv).toContain('Response_Time_Seconds,Base_Points,Speed_Bonus,Streak_Bonus,Total_Points');

    hostSocket.disconnect();
    s2Socket.disconnect();
    s1ReconnectSocket.disconnect();
  }, 15000);
});

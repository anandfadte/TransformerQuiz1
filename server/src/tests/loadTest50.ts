import { AddressInfo } from 'node:net';
import request from 'supertest';
import { io as ioClient, Socket } from 'socket.io-client';
import { createAppBundle } from '../app.js';
import { config } from '../config.js';
import { createDatabase } from '../db/database.js';

async function runLoadTest50() {
  const STUDENT_COUNT = 50;
  const db = createDatabase(':memory:');
  const bundle = createAppBundle(db);

  await new Promise<void>((resolve) => {
    bundle.httpServer.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = bundle.httpServer.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const startedAt = Date.now();

  try {
    // 1. Host login & create 3-question session
    const loginRes = await request(bundle.app)
      .post('/api/auth/login')
      .send({ username: config.defaultHostUsername, password: config.defaultHostPassword })
      .expect(200);
    const hostToken = loginRes.body.token as string;

    const qRes = await request(bundle.app)
      .get('/api/questions')
      .set('Authorization', `Bearer ${hostToken}`)
      .expect(200);
    const qIds = qRes.body.questions.slice(0, 3).map((q: { id: number }) => q.id);

    const sessionRes = await request(bundle.app)
      .post('/api/sessions')
      .set('Authorization', `Bearer ${hostToken}`)
      .send({
        title: '50-Student Classroom Load Test',
        questionIds: qIds,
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

    const { sessionId, pinCode } = sessionRes.body as { sessionId: string; pinCode: string };

    // 2. Connect host socket
    const hostSocket = ioClient(baseUrl, { transports: ['websocket'] });
    await new Promise<void>((resolve, reject) => {
      hostSocket.on('connect', () => {
        hostSocket.emit('host:join_session', { sessionId, token: hostToken }, (res: { ok: boolean }) => {
          if (res.ok) resolve();
          else reject(new Error('Host socket join failed'));
        });
      });
    });

    // 3. Register and connect 50 simultaneous students
    const joinPromises = Array.from({ length: STUDENT_COUNT }, (_, idx) =>
      request(bundle.app)
        .post('/api/sessions/join')
        .send({ pinCode, studentName: `Student_${String(idx + 1).padStart(2, '0')}` })
        .expect(200)
    );
    const joinResults = await Promise.all(joinPromises);

    const sockets: Socket[] = [];
    await Promise.all(
      joinResults.map(
        (res) =>
          new Promise<void>((resolve, reject) => {
            const s = ioClient(baseUrl, { transports: ['websocket'] });
            sockets.push(s);
            s.on('connect', () => {
              s.emit(
                'student:join_session',
                {
                  sessionId,
                  studentId: res.body.studentId,
                  reconnectToken: res.body.reconnectToken,
                },
                (ack: { ok: boolean; error?: string }) => {
                  if (ack.ok) resolve();
                  else reject(new Error(ack.error));
                }
              );
            });
          })
      )
    );

    const connectElapsedMs = Date.now() - startedAt;

    // 4. Run through all 3 questions with all 50 students submitting concurrently
    const optionsPool: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
    let totalAcceptedSubmissions = 0;

    for (let qIdx = 0; qIdx < 3; qIdx++) {
      const closedPromise = new Promise<void>((resolve) => {
        hostSocket.once('quiz:question_closed', () => resolve());
      });

      const startedEventPromise = Promise.all(
        sockets.map(
          (s) =>
            new Promise<void>((resolve) => {
              s.once('quiz:question_started', () => resolve());
            })
        )
      );

      if (qIdx === 0) {
        hostSocket.emit('host:start_quiz', { sessionId });
      } else {
        hostSocket.emit('host:next_question', { sessionId });
      }
      await startedEventPromise;

      const submitResults = await Promise.all(
        sockets.map(
          (s, sIdx) =>
            new Promise<boolean>((resolve) => {
              const choice = sIdx % 2 === 0 ? 'A' : optionsPool[(sIdx + qIdx) % 4];
              s.emit(
                'student:submit_answer',
                {
                  sessionId,
                  studentId: joinResults[sIdx].body.studentId,
                  selectedOptionKey: choice,
                },
                (ack: { ok: boolean }) => resolve(ack.ok)
              );
            })
        )
      );

      totalAcceptedSubmissions += submitResults.filter(Boolean).length;
      await closedPromise;

      await new Promise<void>((resolve) => {
        hostSocket.emit('host:reveal_answer', { sessionId }, () => resolve());
      });
    }

    await new Promise<void>((resolve) => {
      hostSocket.emit('host:terminate_quiz', { sessionId }, () => resolve());
    });

    const analyticsRes = await request(bundle.app)
      .get(`/api/sessions/${sessionId}/analytics`)
      .set('Authorization', `Bearer ${hostToken}`)
      .expect(200);

    const totalDurationMs = Date.now() - startedAt;

    console.log('=== 50-Student Simultaneous Load Test Results ===');
    console.log(`Connected Students: ${analyticsRes.body.kpis.totalRegisteredParticipants}`);
    console.log(`50-Student Connect Time: ${connectElapsedMs} ms`);
    console.log(`Total Accepted Submissions (50 x 3): ${totalAcceptedSubmissions} / 150`);
    console.log(`Quiz Completion Rate: ${analyticsRes.body.kpis.quizCompletionRate}%`);
    console.log(`Average Classroom Score: ${analyticsRes.body.kpis.averageClassroomScore}`);
    console.log(`Total End-to-End Duration: ${totalDurationMs} ms`);

    if (analyticsRes.body.kpis.totalRegisteredParticipants !== 50) {
      throw new Error('Expected 50 registered participants');
    }
    if (totalAcceptedSubmissions !== 150) {
      throw new Error(`Expected 150 submissions, got ${totalAcceptedSubmissions}`);
    }

    sockets.forEach((s) => s.disconnect());
    hostSocket.disconnect();
  } finally {
    bundle.manager.clearAllTimers();
    bundle.io.close();
    await new Promise<void>((resolve) => bundle.httpServer.close(() => resolve()));
    db.close();
  }
}

runLoadTest50().catch((err) => {
  console.error('Load test failed:', err);
  process.exit(1);
});

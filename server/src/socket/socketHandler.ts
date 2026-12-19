import { DatabaseSync } from 'node:sqlite';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { QuizSessionManager } from '../engine/quizSessionManager.js';
import { verifyHostToken } from '../middleware/auth.js';

interface SocketMeta {
  role?: 'host' | 'student';
  sessionId?: string;
  studentId?: string;
  hostId?: number;
}

export function attachSocketHandlers(
  io: SocketIOServer,
  db: DatabaseSync,
  manager: QuizSessionManager
): void {
  manager.attachIO(io);

  io.on('connection', (socket: Socket) => {
    const meta: SocketMeta = {};

    socket.on(
      'host:join_session',
      (
        payload: { sessionId: string; token: string },
        ack?: (res: { ok: boolean; error?: string }) => void
      ) => {
        try {
          const decoded = verifyHostToken(payload.token);
          const session = manager.getSessionById(payload.sessionId);
          if (!session || session.host_id !== decoded.hostId) {
            ack?.({ ok: false, error: 'Unauthorized host access to session' });
            return;
          }

          meta.role = 'host';
          meta.sessionId = payload.sessionId;
          meta.hostId = decoded.hostId;

          socket.join(`session:${payload.sessionId}`);
          socket.join(`host:${payload.sessionId}`);
          ack?.({ ok: true });
        } catch (err) {
          ack?.({ ok: false, error: (err as Error).message });
        }
      }
    );

    socket.on(
      'student:join_session',
      (
        payload: { sessionId: string; studentId: string; reconnectToken: string },
        ack?: (res: { ok: boolean; error?: string; state?: unknown }) => void
      ) => {
        try {
          const studentRow = db
            .prepare('SELECT id FROM students WHERE id = ? AND reconnect_token = ?')
            .get(payload.studentId, payload.reconnectToken);
          if (!studentRow) {
            ack?.({ ok: false, error: 'Invalid student session credentials' });
            return;
          }

          const participantRow = db
            .prepare(
              'SELECT id FROM session_participants WHERE session_id = ? AND student_id = ?'
            )
            .get(payload.sessionId, payload.studentId);
          if (!participantRow) {
            ack?.({ ok: false, error: 'Student is not enrolled in this quiz session' });
            return;
          }

          meta.role = 'student';
          meta.sessionId = payload.sessionId;
          meta.studentId = payload.studentId;

          socket.join(`session:${payload.sessionId}`);
          manager.markSocketConnected(payload.sessionId, payload.studentId, socket.id);

          const state = manager.getStudentReconnectState(payload.sessionId, payload.studentId);
          ack?.({ ok: true, state });
        } catch (err) {
          ack?.({ ok: false, error: (err as Error).message });
        }
      }
    );

    socket.on(
      'student:submit_answer',
      (
        payload: {
          sessionId: string;
          studentId: string;
          selectedOptionKey?: 'A' | 'B' | 'C' | 'D';
          activityPayload?: Record<string, unknown>;
        },
        ack?: (res: { ok: boolean; error?: string; responseTimeSeconds?: number }) => void
      ) => {
        try {
          if (meta.role !== 'student' || meta.studentId !== payload.studentId) {
            ack?.({ ok: false, error: 'Unauthorized student submission' });
            return;
          }
          const result = manager.submitAnswer({
            sessionId: payload.sessionId,
            studentId: payload.studentId,
            selectedOptionKey: payload.selectedOptionKey,
            activityPayload: payload.activityPayload,
          });
          ack?.({ ok: true, responseTimeSeconds: result.responseTimeSeconds });
        } catch (err) {
          ack?.({ ok: false, error: (err as Error).message });
        }
      }
    );

    const handleHostAction = (
      actionName: string,
      fn: (sessionId: string) => unknown,
      payload: { sessionId: string },
      ack?: (res: { ok: boolean; error?: string; data?: unknown }) => void
    ) => {
      try {
        if (meta.role !== 'host' || meta.sessionId !== payload.sessionId) {
          ack?.({ ok: false, error: `Host authorization required for ${actionName}` });
          return;
        }
        const data = fn(payload.sessionId);
        ack?.({ ok: true, data });
      } catch (err) {
        ack?.({ ok: false, error: (err as Error).message });
      }
    };

    socket.on('host:start_quiz', (p, ack) =>
      handleHostAction('start_quiz', (id) => manager.startQuiz(id), p, ack)
    );
    socket.on('host:pause_quiz', (p, ack) =>
      handleHostAction('pause_quiz', (id) => manager.pauseQuiz(id), p, ack)
    );
    socket.on('host:resume_quiz', (p, ack) =>
      handleHostAction('resume_quiz', (id) => manager.resumeQuiz(id), p, ack)
    );
    socket.on('host:close_question', (p, ack) =>
      handleHostAction('close_question', (id) => manager.closeCurrentQuestion(id), p, ack)
    );
    socket.on('host:reveal_answer', (p, ack) =>
      handleHostAction('reveal_answer', (id) => manager.revealAnswer(id), p, ack)
    );
    socket.on('host:show_leaderboard', (p, ack) =>
      handleHostAction('show_leaderboard', (id) => manager.showLeaderboard(id), p, ack)
    );
    socket.on('host:next_question', (p, ack) =>
      handleHostAction('next_question', (id) => manager.nextQuestion(id), p, ack)
    );
    socket.on('host:terminate_quiz', (p, ack) =>
      handleHostAction('terminate_quiz', (id) => manager.completeQuiz(id), p, ack)
    );

    socket.on('disconnect', () => {
      if (meta.role === 'student') {
        manager.markSocketDisconnected(socket.id);
      }
    });
  });
}

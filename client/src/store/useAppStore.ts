import { create } from 'zustand';

interface StudentSessionInfo {
  sessionId: string;
  pinCode: string;
  studentId: string;
  studentName: string;
  reconnectToken: string;
}

interface HostUser {
  id: number;
  username: string;
  displayName: string;
}

interface AppState {
  reducedMotion: boolean;
  soundEnabled: boolean;
  hostToken: string | null;
  hostUser: HostUser | null;
  studentSession: StudentSessionInfo | null;
  practiceBestScore: number;
  setReducedMotion: (val: boolean) => void;
  setSoundEnabled: (val: boolean) => void;
  setHostAuth: (token: string | null, user: HostUser | null) => void;
  setStudentSession: (info: StudentSessionInfo | null) => void;
  updatePracticeBestScore: (score: number) => void;
}

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const useAppStore = create<AppState>((set, get) => ({
  reducedMotion: readStorage<boolean>('tq_reduced_motion', false),
  soundEnabled: readStorage<boolean>('tq_sound_enabled', true),
  hostToken: readStorage<string | null>('tq_host_token', null),
  hostUser: readStorage<HostUser | null>('tq_host_user', null),
  studentSession: readStorage<StudentSessionInfo | null>('tq_student_session', null),
  practiceBestScore: readStorage<number>('tq_practice_best', 0),

  setReducedMotion: (val) => {
    localStorage.setItem('tq_reduced_motion', JSON.stringify(val));
    document.documentElement.setAttribute('data-reduced-motion', String(val));
    set({ reducedMotion: val });
  },

  setSoundEnabled: (val) => {
    localStorage.setItem('tq_sound_enabled', JSON.stringify(val));
    set({ soundEnabled: val });
  },

  setHostAuth: (token, user) => {
    if (token && user) {
      localStorage.setItem('tq_host_token', JSON.stringify(token));
      localStorage.setItem('tq_host_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('tq_host_token');
      localStorage.removeItem('tq_host_user');
    }
    set({ hostToken: token, hostUser: user });
  },

  setStudentSession: (info) => {
    if (info) {
      localStorage.setItem('tq_student_session', JSON.stringify(info));
    } else {
      localStorage.removeItem('tq_student_session');
    }
    set({ studentSession: info });
  },

  updatePracticeBestScore: (score) => {
    const current = get().practiceBestScore;
    if (score > current) {
      localStorage.setItem('tq_practice_best', JSON.stringify(score));
      set({ practiceBestScore: score });
    }
  },
}));

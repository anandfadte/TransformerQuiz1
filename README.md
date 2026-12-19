# Transformer Quest

**Learn. Compete. Master Transformers.**

Transformer Quest is a full-stack, Kahoot-style interactive classroom learning platform designed to help beginner-level engineering students master Transformer architecture in Machine Learning through real-time multiplayer quizzes, interactive activities, visual simulations, instant conceptual feedback, and rule-based classroom analytics.

---

## Features

- **Landing Page**: Futuristic AI-themed interface with quick entry to Join a Game, Host a Game, Individual Practice Mode, and the Interactive Learning Playground.
- **Professor / Host Dashboard**:
  - Secure host authentication (JWT).
  - Create quiz sessions with unique 6-digit PINs, QR codes, and shareable join URLs.
  - Customize question selection, timers, randomization, speed/streak bonuses, leaderboard, and explanations.
  - Real-time classroom control (Start, Pause, Resume, Close Question, Reveal Answer, Show Leaderboard, Next Question, Terminate).
  - Question Bank CRUD (Add, Edit, Delete questions).
  - Single-page Analytics Dashboard with 11 KPI cards, 10 interactive charts, 5 filters, and rule-based learning gap detection (`<40%` Critical, `40-59%` Requires revision, `60-79%` Satisfactory, `>=80%` Strong).
  - Export **Student Performance Report** and **Detailed Question Response Report** as CSV.
- **Classroom Projector Mode**: Full-screen view with large typography, 4 color-and-shape coded answer cards (A Triangle, B Diamond, C Circle, D Square), live answer counter, distribution chart, visual explanations, animated leaderboard, and top-3 Winner Podium with confetti.
- **Student Interface**: Join via 6-digit PIN or QR scan with no account needed; synchronized countdowns; immediate feedback; streaks & achievement badges; automatic reconnection recovery; final personalized revision topics.
- **Preloaded Content**:
  - **30 curated MCQs** across 3 difficulty levels (Fundamentals, Components, Applications & Scenarios).
  - **5 Special Interactive Activities** (Attention Relationship Click, Arrange Transformer Components, Q/K/V Library Matching, Attention Weight Bar + Softmax Sliders, Architecture Matching).
  - **7 Interactive Transformer Simulations** (Tokenization, Embeddings, Positional Encoding, Self-Attention Heatmap, Query/Key/Value Step-by-Step, Multi-Head Attention, and Full 14-Component Encoder–Decoder Architecture).
- **Accessibility**: Reduced-motion toggle and sound effects mute toggle.

---

## Technology Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS v4, Framer Motion, Zustand, Lucide Icons, Recharts, `qrcode.react`, `canvas-confetti`.
- **Backend**: Node.js, Express.js, Socket.IO, Zod, JWT (`jsonwebtoken`), `bcryptjs`, `express-rate-limit`, `helmet`.
- **Database**: SQLite (via Node built-in `node:sqlite` with WAL mode & foreign keys).
- **Testing**: Vitest, Supertest, Testing Library, Playwright.

---

## Local Development Setup

### 1. Prerequisites
- Node.js **v22.12+** or **v24+** (uses built-in `node:sqlite` — no C++ compiler needed).

### 2. Install Dependencies
```bash
npm install
npm --prefix server install
npm --prefix client install
```

### 3. Configure Environment
Copy `.env.example` to `.env` in the repository root:
```bash
cp .env.example .env
```

> **Important for Classroom QR Codes across Separate Devices:**
> Update `PUBLIC_APP_URL` in `.env` to your laptop's LAN IP or deployed HTTPS domain (for example, `PUBLIC_APP_URL=http://192.168.1.42:5173` in development or `https://quiz.your-university.edu` in production) so students scanning the QR code on smartphones reach the application instead of `localhost`.

### 4. Seed the Database (optional; auto-seeds on server startup)
```bash
npm run seed
```

### 5. Start Both Frontend & Backend Together
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API & Socket.IO: `http://localhost:4000`
- Default Host Login: username `professor`, password `transformer-quest-admin` (configure in `.env`).

---

## Automated Tests

```bash
# Run server unit & integration tests (Vitest)
npm --prefix server run test

# Run 50 simultaneous students Socket.IO load test
npm run test:load

# Run client UI component tests
npm --prefix client run test

# Run Playwright end-to-end tests
npm run test:e2e
```

---

## Production Deployment (Node.js + Persistent SQLite)

Transformer Quest requires a persistent Node.js server with WebSocket support (do **not** deploy solely to static hosts like GitHub Pages). Suitable hosts include a university VM, Railway, Render, Fly.io, or a Docker container with a mounted persistent disk.

1. Set environment variables on your host:
   - `NODE_ENV=production`
   - `PORT=4000`
   - `DATABASE_PATH=/data/transformer_quest.db` (pointing to a persistent volume)
   - `JWT_SECRET=<strong-random-64-char-secret>`
   - `DEFAULT_HOST_USERNAME=<your-admin-user>`
   - `DEFAULT_HOST_PASSWORD=<strong-password>`
   - `PUBLIC_APP_URL=https://your-domain.com`
   - `CLIENT_ORIGIN=https://your-domain.com`
2. Build client and server:
   ```bash
   npm run build
   ```
3. Start the production server (serves both the REST/Socket.IO backend and the built React client from `client/dist`):
   ```bash
   npm start
   ```
4. Place a TLS reverse proxy (Nginx, Caddy, or platform TLS) in front of port `4000` so all traffic uses `HTTPS` / `WSS`.

# Cadence — Engineering Kanban & Cycle Tracker

Fullstack Kanban & cycle tracker built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and **Drizzle ORM + Neon Postgres**.

## Features
- **Board, List & Cycle Views:** Switch with topbar tabs or `1` / `2` / `3`.
- **WIP Limits & Capacity Bars:** Column-level work-in-progress tracking (`3 / 4`, `2 / 3`).
- **Focus & Triage Strip:** One-click filters for `My focus`, `Blocked`, `PR ready`, and `Due today`.
- **Keyboard-First Command Palette (`Ctrl+K` / `⌘K`):** Fuzzy search issues and run quick actions (`S`, `P`, `B`, `C`, `?`).
- **Optimistic Drag-and-Drop:** Instant UI state updates with automatic rollback on API failure.
- **Issue Detail Drawer:** Inline editing, subtasks checklist, dependency linking (`Blocked by`), and activity comments.

## Local Development
```bash
npm install
npm run dev
```
Open `http://localhost:3000`. Without `DATABASE_URL`, Cadence automatically uses a local file-backed store (`.data/cadence.json`) with realistic seeded issues.

## Deploy to Vercel + Neon Postgres
1. Push this repo to GitHub and import into **Vercel**.
2. Add **Neon Postgres** from the Vercel Marketplace (sets `DATABASE_URL`).
3. Push the Drizzle schema:
   ```bash
   npx drizzle-kit push
   ```
4. Deploy — the app auto-seeds on first request if the `issues` table is empty.

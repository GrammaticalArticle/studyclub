# Study Club AI

A mobile-first, multi-character study and group-chat web app powered by **Groq** (`openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b` vision, and `whisper-large-v3-turbo` speech-to-text). Built with **Next.js 16**, **React 19**, and **Tailwind CSS v4**, ready to push to **GitHub** and deploy on **Vercel** or **Render**.

## Features

- **3 Characters (switch anytime):** **Alya**, **Hatsune Miku**, and **Kasane Teto**, each with their own greeting, quick prompt chips, palette, and custom portrait slot.
- **Multi-Chat Threads:** Separate threads for homework, exams, or random chats. Rename, pin, search, and delete threads from the sidebar.
- **3-Layer Real Memory:**
  - **Admin Facts:** Highest priority, always overrides personal facts.
  - **Personal Facts:** Per-member (`Hugo`, `Omar`, etc.). Supports `!remember key = value`, regex rules (Swedish & English), and automatic JSON fact extraction.
  - **Cross-Chat Summaries:** Every thread is automatically summarized (`openai/gpt-oss-20b` JSON mode) and ranked by keyword overlap + recency so chatting in Thread B remembers context from Thread A.
- **Shared Multi-Device Storage:**
  - **Upstash Redis Mode** (recommended for Hugo + Omar on separate phones/laptops): Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. Uses a Redis Hash so concurrent edits to different threads never overwrite each other.
  - **Local Server File Mode:** Automatically writes to `data/club-state.json` when running locally or on a Node server without Redis.
  - **Browser Storage Fallback:** Automatically uses `localStorage` on Vercel if Redis is not configured yet.
- **Homework Photos & File Attachments:** Upload images (compressed client-side and auto-routed to multimodal `qwen/qwen3.8-27b`) or small text/code files (up to 200 KB).
- **Voice Input & Read-Aloud:** Mic dictation via Groq `whisper-large-v3-turbo` (`/api/transcribe`) and browser Text-to-Speech (auto-detects English, Swedish, and Russian snippets).
- **Passcode Gate:** Set `CLUB_PASSCODE` so strangers on the internet cannot drain your Groq API quota. Uses HMAC-SHA256 signed `HttpOnly` cookies.
- **Drop-In `broclubai.py` Migration:** Open **Memory Bank -> Import / Export** to import your existing `admin_memory.json`, `personal_memory.json`, or `chat_memory.json` directly.
- **PWA Installable:** Includes `manifest.ts` and an "Add the club to your home screen" prompt.

## Quick Start (Local)

```bash
npm install
cp .env.example .env.local
# Add your GROQ_API_KEY (and optional CLUB_PASSCODE) inside .env.local
npm run dev
```

Open `http://localhost:3000`.

## Character Portraits

Built-in vector emblems render automatically out of the box. To use your own art:

- **Option A (repo):** Drop `alya.png`, `miku.png`, or `teto.png` (`.webp` / `.jpg` also supported) into `public/characters/`.
- **Option B (no git needed):** Upload portraits per character inside the app under **Settings -> Character Portraits**.

## Deploy to Vercel (Recommended)

1. Push this folder to a **GitHub** repo (make sure `.env.local` is never committed; it is already in `.gitignore`).
2. Import the repo on [Vercel](https://vercel.com).
3. Add environment variables in **Project Settings -> Environment Variables**:
   - `GROQ_API_KEY` (required)
   - `CLUB_PASSCODE` (strongly recommended before sharing the URL)
   - Optional shared DB for Hugo + Omar across devices: add **Upstash Redis** (free tier: 10,000 commands/day), which sets `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
4. Deploy!

## Deploy to Render

1. Push this folder to a **GitHub** repo.
2. In Render, click **New -> Blueprint** (reads `render.yaml`) or **New -> Web Service**:
   - Build Command: `npm install && npm run build`
   - Start Command: `npm start`
3. Add `GROQ_API_KEY`, `CLUB_PASSCODE`, and (recommended for persistence across free-tier restarts) `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`.

## Scripts

- `npm run dev` - start local dev server
- `npm run typecheck` - run TypeScript checker (`tsc --noEmit`)
- `npm run build` - production build (Turbopack)
- `npm start` - run production server

# MINDSPACE — Adaptive AI Learning Platform

deployment link: https://mindspace-three-blush.vercel.app/
A production-minded Next.js App Router application that turns any topic into an interactive lesson. Gemini chooses from a registry of structured components (text, charts, tables, code, diagrams, MCQs, flashcards, free-response inputs, callouts and steps), and the app validates every response with Zod before rendering.

The visual system is translated 1:1 from `DESIGN/code.html` — the same Material 3 tokens, typography, spacing, sidebar, editorial canvas and bottom composer, in both dark and light themes.

## Quick start

```bash
npm install
cp .env.example .env.local
npm run dev
```

With no credentials the app runs in **demo mode**: a deterministic local lesson engine, seeded conversations and progress. That makes the full product flow usable end-to-end before you connect external services.

### Connect the real services

```bash
# .env.local
GEMINI_API_KEY=...
GEMINI_MODEL=gemini-2.5-flash

NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...   # optional; RLS-scoped client is used when absent
```

Then run `supabase/migrations/0001_init.sql` in the Supabase SQL editor (or `supabase db push`). It creates `profiles`, `conversations`, `messages`, `user_memory`, `learning_progress` and `assessments`, plus indexes, a profile trigger and per-user RLS policies.

Deploy to Vercel by importing the repo and adding the same environment variables. No special build configuration is required.

## How it works

1. **Adaptive chat** — `POST /api/chat` reads relevant approved memory and recent turns, asks Gemini for a single JSON object (HTTP streaming via Gemini SSE, relayed to the browser as SSE — no WebSockets), validates it with Zod, sanitises it, persists both messages, and streams `meta` / `delta` / `status` / `result` events. The client shows live prose extraction while the JSON streams, then swaps to validated components.
2. **Component registry** — `src/components/blocks/block-renderer.tsx` maps each Zod block type to a renderer. Recharts powers charts, Shiki highlights code, Mermaid renders diagrams with `securityLevel: 'strict'`, and MCQs/flashcards/inputs post learning events.
3. **Memory** — `src/app/api/summary/route.ts` assesses the transcript, progress and memory. Proposed updates are shown in the summary screen, editable, and only written after an explicit approve call to `POST /api/memory`.
4. **Progress** — every concept check and flashcard records an event through `POST /api/progress`; `GET /api/progress` feeds the dashboard's mastery charts, accuracy, weak areas and history.
5. **Auth & data** — Supabase Auth with cookie sessions refreshed by `src/proxy.ts`. Server code uses either a service-role client (with explicit `user_id` filters) or an RLS-scoped user client. Browser code only ever sees the public anon key.

## Safety

- Gemini keys and the service-role key are read only in server modules marked `server-only`.
- Every external AI response is validated and sanitised; raw HTML/JS is stripped from prose, diagram code and memory values.
- No `dangerouslySetInnerHTML` for model text. It is used only for Shiki's escaped output and for Mermaid SVG after sanitisation.
- Mermaid runs with `securityLevel: 'strict'`; `foreignObject`, scripts, inline handlers and `javascript:` URLs are removed from its output.
- Supabase RLS restricts every table to `auth.uid() = user_id`.

## Structure

```
src/app/(app)             Workspace, explore, progress, summary
src/app/api               chat, summary, memory, progress, conversations
src/components/blocks     Adaptive component registry
src/components/layout     Persistent responsive sidebar and header
src/lib/ai                Prompts, Zod schemas, Gemini SSE client, demo engine
src/lib/data              Supabase + in-memory demo data adapters
src/lib/supabase          Browser, RLS server and service-role clients
supabase/migrations       Schema and RLS policies
```

## Scripts

- `npm run dev` — development server
- `npm run build` / `npm start` — production build and server
- `npm run typecheck` — TypeScript check

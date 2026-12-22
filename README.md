# Aether — Realtime Collaborative Chat + Streaming AI

A modern, full-stack realtime chat workspace built for software teams, featuring end-to-end typed WebSockets, multi-room collaboration, code snippet attachments, live WebSocket telemetry, and token-by-token streaming AI.

## Tech Stack

- **Monorepo**: npm workspaces (`packages/shared`, `apps/server`, `apps/web`)
- **Shared Contracts (`@aether/shared`)**: TypeScript + Zod runtime validation + typed Socket.IO `ClientToServerEvents` & `ServerToClientEvents`
- **Backend (`@aether/server`)**: Node.js, Express, Socket.IO, atomic JSON store (`apps/server/data/store.json`), multi-provider SSE/NDJSON AI streaming
- **Frontend (`@aether/web`)**: React 19, TypeScript, Vite 6, Tailwind CSS v4, Framer Motion, Lucide Icons, `react-markdown` + `remark-gfm`

## AI Integration

Works immediately out of the box with the built-in **Aether Local Demo Engine**, and supports live streaming from:
- **Google Gemini** (`GEMINI_API_KEY`)
- **OpenAI** (`OPENAI_API_KEY`)
- **Groq** (`GROQ_API_KEY`)
- **Local Ollama** (`http://localhost:11434`)

Configure provider keys in `.env` or live via the in-app **AI Settings** modal.

## Google Sign-In Setup (Optional)

1. Go to [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials) and create an **OAuth 2.0 Client ID** (Web application).
2. Add `http://localhost:5173` (and `http://localhost:4000` if serving built static assets) to **Authorized JavaScript origins**.
3. Copy `.env.example` to `.env` and set `GOOGLE_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID` (or paste your Client ID directly on the Login page).

## Quick Start

```bash
npm install
npm run build
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend / Socket.IO: `http://localhost:4000`

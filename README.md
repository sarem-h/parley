# Parley

Parley is a standalone voice AI platform for real-time phone conversations. It accepts inbound calls through LiveKit SIP, routes audio through a low-latency speech pipeline, generates responses with Azure OpenAI, synthesizes speech with Azure Speech Services, and exposes a focused operator console for live monitoring and transcript review.

This project is intentionally isolated from the broader workspace. The repository contains only the Parley application and its supporting assets.

## Links

- Repository: https://github.com/sarem-h/parley
- Deployment: Pending Azure deployment

## Overview

Parley is designed around a simple production-oriented flow:

1. A caller enters the system through SIP and is routed into a LiveKit room.
2. The backend receives a LiveKit webhook and creates a tracked call record.
3. A LiveKit agent joins the room automatically.
4. Caller speech is transcribed with Azure Speech Services.
5. Azure OpenAI generates the assistant response.
6. Azure Speech Services synthesizes the reply back to the caller.
7. Real-time transcripts and call state are pushed to the operator UI over Socket.IO.
8. Ended calls are retained in SQLite for history and transcript inspection.

The result is a minimal, modern call operations surface with a deliberately narrow scope: active calls, live transcripts, and historical review.

## Key Capabilities

- Real-time inbound call orchestration with LiveKit SIP and webhooks
- Low-latency conversational loop using Azure OpenAI and Azure Speech Services
- Barge-in friendly voice configuration so user speech can interrupt assistant output
- Real-time operator dashboard for active call visibility and transcript inspection
- Persistent call history and transcript storage via SQLite
- Clean separation between backend, agent runtime, shared models, and frontend UI
- Standalone deployment model independent from the rest of the workspace

## Architecture

### Runtime Components

- `src/server`
  Hono-based API server responsible for webhook ingestion, call lifecycle management, persistence, and Socket.IO event broadcasting.

- `src/agent`
  LiveKit agent runtime that performs the conversational loop: STT, LLM inference, and TTS playback.

- `src/client`
  React and Vite-based single-page operator console for current calls and historical transcripts.

- `src/shared`
  Shared TypeScript contracts used across the server and UI.

### Core Technology Choices

- Web framework: Hono
- Realtime transport: Socket.IO
- Telephony and media rooms: LiveKit
- LLM: Azure OpenAI (`gpt-4o-mini` by default)
- Speech-to-text: Azure Speech Services
- Text-to-speech: Azure Speech Services
- Persistence: SQLite via `better-sqlite3`
- Frontend: React + Vite + Tailwind CSS v4

## Repository Structure

```text
parley/
├── src/
│   ├── agent/
│   ├── client/
│   ├── server/
│   └── shared/
├── db/
├── .env
├── .env.example
├── package.json
├── tsconfig.json
├── tsconfig.server.json
└── vite.config.ts
```

## Local Development

### Prerequisites

- Node.js 20+
- npm 10+
- A LiveKit project with SIP configured
- Azure OpenAI deployment access
- Azure Speech Services resource

### Environment Variables

Create `.env` in the project root. A starter template is provided in `.env.example`.

Required values:

- `PORT`
- `WEB_PORT`
- `BASE_URL`
- `LIVEKIT_URL`
- `LIVEKIT_API_KEY`
- `LIVEKIT_API_SECRET`
- `LIVEKIT_ROOM_PREFIX`
- `AZURE_OPENAI_ENDPOINT`
- `AZURE_OPENAI_KEY`
- `AZURE_OPENAI_DEPLOYMENT`
- `AZURE_OPENAI_API_VERSION`
- `AZURE_SPEECH_KEY`
- `AZURE_SPEECH_REGION`
- `AZURE_SPEECH_RECOGNITION_LANGUAGE`
- `AZURE_SPEECH_VOICE`

### Install

```bash
npm install
```

### Run Locally

```bash
npm run dev
```

This starts:

- API server on `http://localhost:7003`
- Web UI on `http://localhost:7001`
- LiveKit agent worker in development mode

### Type Check

```bash
npm run check
```

### Production Build

```bash
npm run build
```

## Scripts

- `npm run dev`
  Runs the API server, LiveKit agent, and Vite client concurrently.

- `npm run dev:server`
  Starts the Hono backend in watch mode.

- `npm run dev:agent`
  Starts the LiveKit agent in watch mode.

- `npm run dev:client`
  Starts the Vite development server.

- `npm run check`
  Runs TypeScript validation for both server and client code.

- `npm run build`
  Produces a production build for the server and client.

## API Surface

### Health

- `GET /api/health`

### Calls

- `GET /api/calls/active`
- `GET /api/calls/history`
- `GET /api/calls/:id/transcript`
- `POST /api/calls/:id/answer`
- `POST /api/calls/:id/hangup`

### Internal

- `POST /api/internal/transcript`

### Webhooks

- `POST /api/webhook`

## Data Model

Parley stores operational state in SQLite with two primary tables:

- `calls`
  Tracks call identity, room name, caller metadata, lifecycle status, timestamps, and access metadata.

- `transcripts`
  Stores ordered transcript entries keyed by call, including speaker, content, timestamp, and finality.

This keeps the system lightweight while preserving enough history for review and debugging.

## Deployment Notes

Parley is structured for cloud deployment, with Azure as the intended target environment.

Recommended deployment shape:

- Backend and agent hosted in Azure Container Apps or another container-based compute target
- Static frontend hosted separately or served behind the same domain
- Environment variables injected through Azure configuration
- Public webhook endpoint exposed for LiveKit event delivery

Before production deployment, the following should be finalized:

- Secure secret management
- Public webhook routing
- Health probes and restart policies
- Centralized logging and metrics
- Persistent database strategy if multi-instance scaling is required

## Status

Current state:

- Standalone application implemented
- Type checks passing
- Production build passing
- Ready for repository review and next-step deployment work

Deployment URL is intentionally marked as pending until the Azure environment is provisioned and verified.
# Story → Animated Video Dashboard

Full-stack dashboard that:
- Authenticates users with Google
- Turns a story into a narrated scene-based video (images + TTS + FFmpeg)
- Lets users preview/edit/regenerate
- Uploads finished videos to YouTube (YouTube Data API)

## Monorepo structure
- `apps/web`: Next.js (dashboard UI + NextAuth)
- `apps/api`: Express (generation pipeline + storage + YouTube upload)

## Prereqs
- Node.js 20+ (you have Node 22, good)
- MongoDB connection string (Atlas recommended)

### Optional (recommended for real generation)
- OpenAI API key (scene breakdown)
- Google Cloud Text-to-Speech credentials
- Image generation API key (Replicate / Stability / etc.)

## Setup

1) Install dependencies (workspace root)

```bash
npm install
```

2) Configure environment variables

- `apps/web/.env.local` (copy from `apps/web/.env.example`)
- `apps/api/.env` (copy from `apps/api/.env.example`)

3) Run in dev

```bash
npm run dev:api
```

In a second terminal:

```bash
npm run dev:web
```

## Notes
- **Video generation**: the API creates a “project” with scenes, generates per-scene images + audio, then stitches with FFmpeg.
- **Fallback mode**: if you don’t provide AI keys, it still generates placeholder scenes so the full pipeline works end-to-end.


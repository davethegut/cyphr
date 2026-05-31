# Cyphr

**Decipher any command** — a thought-leadership demo where you paste a suspicious command or script and get an agentic verdict, powered by a custom Elastic Workflow.

## Architecture

Cyphr is intentionally thin: a standalone web app (external to Elastic Security) is the shell; an **Elastic Workflow** is the brain. The frontend collects input; the server orchestrates calls to Kibana; the workflow runs analysis agents and returns structured verdicts.

```
User → cyphr/app → cyphr/server → Kibana (Elastic Workflow) → verdict
```

## Structure

| Path | Purpose |
|------|---------|
| `app/` | Vite + React + TypeScript frontend |
| `server/` | Node + Express API (health, analyze stub) |
| `workflow/` | Elastic Workflow definitions, agents, samples, seed data |

## Status

**WIP** — scaffolding only. UI, analysis pipeline, and workflow logic are not implemented yet.

## Development

```bash
# Frontend (default Vite port)
cd app && npm install && npm run dev

# API server (default port 3001)
cd server && npm install && cp .env.example .env
npm run dev
```

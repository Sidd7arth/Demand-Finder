# IdeaFlow

AI-powered startup idea discovery platform that scrapes Reddit and Product Hunt daily, uses AI to cluster signals into ranked startup opportunities, and delivers them as a personal daily brief.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL`, `OPENROUTER_API_KEY`, `SESSION_SECRET`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- AI: OpenRouter (google/gemini-3.5-flash) via OPENROUTER_API_KEY
- Scheduler: node-cron (6AM IST = 00:30 UTC daily)
- Frontend: React + Vite + Wouter + TanStack Query + shadcn/ui
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)

## Where things live

- `lib/api-spec/openapi.yaml` — API contract source of truth
- `lib/db/src/schema/` — Drizzle schema: ideas, saved-ideas, scrape-jobs
- `artifacts/api-server/src/services/` — scraper, ai-analyzer, pipeline, scheduler
- `artifacts/api-server/src/routes/` — ideas, dashboard, scrape-routes, stats
- `artifacts/ideaflow/src/pages/` — home, ideas, idea-detail, dashboard, scrape
- `artifacts/ideaflow/src/components/` — layout, idea-card, score-bar

## Architecture decisions

- OpenRouter used directly (not Replit managed) with user's OPENROUTER_API_KEY
- Reddit public JSON API (no auth) for demand signal scraping
- Product Hunt RSS feed for product signals
- AI (gemini-3.5-flash) clusters signals into ideas + checks for known competitors
- Competitor-free ideas sorted first (server-side) — highest opportunity = lowest competition
- No auth — single user (Siddharth) personal tool

## Product

- `/` — Today's 5 AI-curated startup ideas with demand/competition scores
- `/ideas` — Browse all ideas with date filter, sort, competitor-free toggle
- `/ideas/:id` — Full idea detail: problem, solution, sources, competitor list, scores
- `/dashboard` — Personal saved ideas with progress tracking (exploring → launched)
- `/scrape` — Job history + manual scrape trigger; auto-polls every 10s when running

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- OpenRouter uses `OPENROUTER_API_KEY` env var (not the Replit managed integration)
- Daily scrape runs at 00:30 UTC = 6:00 AM IST via node-cron
- `pnpm run typecheck:libs` must be run before api-server typecheck if integrations-openrouter-ai changed
- Reddit public API requires a User-Agent header or requests will be rejected

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details

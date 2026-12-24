# Demand Finder

Demand Finder collects Reddit and Product Hunt signals, uses OpenRouter to suggest startup opportunities, and lets you save and track ideas. Demand scores, competitor lists, and revenue estimates are research leads.

## Local development

Use Node.js 24, pnpm 12.15.0, and PostgreSQL 16. Set DATABASE_URL and OPENROUTER_API_KEY in the API terminal. Keep the database and provider credentials server-side.

1. Run pnpm install --frozen-lockfile.
2. Initialize a fresh development database with pnpm --filter @workspace/db run push.
3. Run pnpm --filter @workspace/api-server dev in the API terminal. It defaults to port 5000.
4. Run pnpm --filter @workspace/ideaflow dev and open http://localhost:5173. Vite forwards /api to the local API server.

Set API_ORIGIN for a different development API address and WEB_PORT to change the Vite port.

## Production

Run pnpm run build, set NODE_ENV=production, and run pnpm start. Express serves the site and API on the same port. Configure DATABASE_URL, OPENROUTER_API_KEY, and a unique DEMAND_FINDER_PASSWORD of at least 16 characters in the host's secrets manager. Serve the app over HTTPS. The access prompt uses the username demand-finder and the configured password. GET /api/healthz serves the platform liveness probe.

The Replit configuration uses the same build and start commands. Review PostgreSQL schema changes in the hosting environment before publishing. The in-process daily scrape runs at 06:00 IST on a single continuously running instance. Autoscale can pause idle instances, so use an always-on deployment for that schedule. The manual scrape remains available inside the app.

See the [implementation notes](replit.md) for the workspace layout.

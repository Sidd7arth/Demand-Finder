import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createRequire } from "node:module";
import { setTimeout as wait } from "node:timers/promises";

const databaseUrl = new URL(process.env.DATABASE_URL ?? "");
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(databaseUrl.hostname), "run smoke checks against an isolated local database");
const { Pool } = createRequire(new URL("../lib/db/package.json", import.meta.url))("pg");
const db = new Pool({ connectionString: databaseUrl.href });
let fixtureId;

const port = process.env.SMOKE_PORT ?? "5815";
const origin = "http://127.0.0.1:" + port;
const password = "local-smoke-password-only";
const authorization = "Basic " + Buffer.from("demand-finder:" + password).toString("base64");
const server = spawn(process.execPath, ["artifacts/api-server/dist/index.mjs"], {
  env: {
    ...process.env,
    NODE_ENV: "production",
    PORT: port,
    DEMAND_FINDER_PASSWORD: password,
    OPENROUTER_API_KEY: "unused-smoke-key",
  },
  stdio: "inherit",
});
const closed = once(server, "close");

try {
  const deadline = Date.now() + 15000;
  let health;
  while (!health && Date.now() < deadline && server.exitCode === null) {
    health = await fetch(origin + "/api/healthz", { signal: AbortSignal.timeout(1000) }).catch(() => undefined);
    if (!health) await wait(200);
  }
  assert.ok(health?.ok, "health endpoint should be live");
  assert.deepEqual(await health.json(), { status: "ok" });

  const locked = await fetch(origin + "/api/ideas");
  assert.equal(locked.status, 401);
  assert.match(locked.headers.get("www-authenticate") ?? "", /^Basic /);

  const blocked = await fetch(origin + "/api/scrape/trigger", {
    method: "POST",
    headers: { authorization, "Sec-Fetch-Site": "cross-site" },
  });
  assert.equal(blocked.status, 403);

  const { rows: [fixture] } = await db.query(
    "INSERT INTO startup_ideas (title, problem, solution, idea_date) VALUES ($1, $2, $3, CURRENT_DATE) RETURNING id",
    ["Smoke opportunity", "A synthetic problem", "A synthetic solution"],
  );
  fixtureId = fixture.id;
  const ideas = await fetch(origin + "/api/ideas?sort=newest", { headers: { authorization } });
  assert.equal(ideas.status, 200);
  const listed = (await ideas.json()).ideas.find((idea) => idea.id === fixtureId);
  assert.equal(listed?.title, "Smoke opportunity");
  assert.equal(listed?.demandScore, 0);
  assert.equal(listed?.isSaved, false);

  const jsonHeaders = { authorization, "Content-Type": "application/json" };
  const save = await fetch(origin + "/api/dashboard", {
    method: "POST", headers: jsonHeaders, body: JSON.stringify({ idea_id: fixtureId }),
  });
  assert.equal(save.status, 201);
  const saved = await save.json();
  assert.equal(saved.ideaId, fixtureId);
  const update = await fetch(origin + "/api/dashboard/" + saved.id, {
    method: "PATCH", headers: jsonHeaders, body: JSON.stringify({ progress_status: "validating" }),
  });
  assert.equal(update.status, 200);
  assert.equal((await update.json()).progressStatus, "validating");
  const dashboard = await fetch(origin + "/api/dashboard", { headers: { authorization } });
  assert.equal(dashboard.status, 200);
  assert.ok((await dashboard.json()).saved_ideas.some((idea) => idea.id === saved.id));
  const remove = await fetch(origin + "/api/dashboard/" + saved.id, {
    method: "DELETE", headers: { authorization },
  });
  assert.equal(remove.status, 204);
  const missingApi = await fetch(origin + "/api/does-not-exist", { headers: { authorization } });
  assert.equal(missingApi.status, 404);
  assert.match(missingApi.headers.get("content-type") ?? "", /^application\/json/);

  for (const route of ["/", "/dashboard"]) {
    const page = await fetch(origin + route, { headers: { authorization, accept: "text/html" } });
    assert.equal(page.status, 200);
    assert.match(await page.text(), /<div id="root"><\/div>/);
  }
  console.log("Production frontend, deep links, API, authentication and PostgreSQL passed.");
} finally {
  if (server.exitCode === null) server.kill();
  await closed;
  try {
    if (fixtureId !== undefined) await db.query("DELETE FROM startup_ideas WHERE id = $1", [fixtureId]);
  } finally {
    await db.end();
  }
}

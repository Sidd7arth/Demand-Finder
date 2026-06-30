import { Router } from "express";
import { db, startupIdeasTable, savedIdeasTable, scrapeJobsTable } from "@workspace/db";
import { eq, desc, sql } from "drizzle-orm";
import { logger } from "../lib/logger";

const router = Router();

router.get("/stats", async (_req, res) => {
  try {
    const today = new Date().toISOString().split("T")[0];

    const [totalIdeas, todayIdeas, competitorFree, totalSaved, lastJob] = await Promise.all([
      db.select({ count: sql<number>`count(*)` }).from(startupIdeasTable),
      db.select({ count: sql<number>`count(*)` }).from(startupIdeasTable).where(eq(startupIdeasTable.ideaDate, today)),
      db.select({ count: sql<number>`count(*)` }).from(startupIdeasTable).where(eq(startupIdeasTable.hasCompetitors, false)),
      db.select({ count: sql<number>`count(*)` }).from(savedIdeasTable),
      db.select().from(scrapeJobsTable).orderBy(desc(scrapeJobsTable.startedAt)).limit(1),
    ]);

    const last = lastJob[0];

    // Calculate next scrape (00:30 UTC = 6:00 AM IST)
    const now = new Date();
    const nextScrape = new Date();
    nextScrape.setUTCHours(0, 30, 0, 0);
    if (nextScrape <= now) nextScrape.setUTCDate(nextScrape.getUTCDate() + 1);

    res.json({
      total_ideas: Number(totalIdeas[0]?.count ?? 0),
      total_ideas_today: Number(todayIdeas[0]?.count ?? 0),
      competitor_free_ideas: Number(competitorFree[0]?.count ?? 0),
      total_signals: 0,
      total_saved: Number(totalSaved[0]?.count ?? 0),
      last_scrape: last?.completedAt?.toISOString() ?? null,
      next_scrape: nextScrape.toISOString(),
      platforms_scraped: ["reddit", "product_hunt"],
    });
  } catch (err) {
    logger.error({ err }, "GET /stats failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

import { Router } from "express";
import { db, scrapeJobsTable } from "@workspace/db";
import { desc } from "drizzle-orm";
import { ListScrapeJobsQueryParams } from "@workspace/api-zod";
import { logger } from "../lib/logger";
import { startScrape } from "../services/pipeline";

const router = Router();

router.post("/scrape/trigger", async (_req, res) => {
  try {
    res.json(await startScrape());
  } catch (err) {
    logger.error({ err }, "Could not start scrape");
    res.status(500).json({ error: "Could not start scrape" });
  }
});

router.get("/scrape/jobs", async (req, res) => {
  try {
    const query = ListScrapeJobsQueryParams.safeParse(req.query);
    const limit = query.success ? (query.data.limit ?? 10) : 10;

    const jobs = await db
      .select()
      .from(scrapeJobsTable)
      .orderBy(desc(scrapeJobsTable.startedAt))
      .limit(limit);

    res.json({ jobs });
  } catch (err) {
    logger.error({ err }, "GET /scrape/jobs failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

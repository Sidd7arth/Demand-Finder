import { Router } from "express";
import { db, scrapeJobsTable } from "@workspace/db";
import { desc } from "drizzle-orm";
import { ListScrapeJobsQueryParams } from "@workspace/api-zod";
import { logger } from "../lib/logger";
import { runFullScrape } from "../services/pipeline";
import { getIsRunning, setIsRunning } from "./scrape-state";

const router = Router();

router.post("/scrape/trigger", async (_req, res) => {
  if (getIsRunning()) {
    const [latestJob] = await db
      .select()
      .from(scrapeJobsTable)
      .orderBy(desc(scrapeJobsTable.startedAt))
      .limit(1);
    return void res.json(latestJob ?? { status: "running", message: "Scrape already in progress" });
  }

  setIsRunning(true);
  runFullScrape()
    .catch((err) => logger.error({ err }, "Manual scrape failed"))
    .finally(() => setIsRunning(false));

  const [latestJob] = await db
    .select()
    .from(scrapeJobsTable)
    .orderBy(desc(scrapeJobsTable.startedAt))
    .limit(1);

  res.json(latestJob ?? { status: "running" });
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

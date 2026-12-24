import { db } from "@workspace/db";
import { scrapeJobsTable, startupIdeasTable, type ScrapeJob } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "../lib/logger";
import { collectSignals } from "./scraper";
import { analyzeSignals } from "./ai-analyzer";

let currentScrape: Promise<ScrapeJob> | undefined;

export function startScrape(): Promise<ScrapeJob> {
  if (!currentScrape) currentScrape = createScrape();
  return currentScrape;
}

async function createScrape(): Promise<ScrapeJob> {
  try {
    const [job] = await db
      .insert(scrapeJobsTable)
      .values({ status: "running", startedAt: new Date() })
      .returning();

    void processScrape(job)
      .catch((err) => logger.error({ err, jobId: job.id }, "Scrape pipeline failed"))
      .finally(() => { currentScrape = undefined; });
    return job;
  } catch (error) {
    currentScrape = undefined;
    throw error;
  }
}

async function processScrape(job: ScrapeJob): Promise<void> {
  const today = job.startedAt.toISOString().slice(0, 10);
  logger.info({ jobId: job.id, date: today }, "Scrape pipeline started");

  try {
    const signals = await collectSignals();
    const ideas = await analyzeSignals(signals, today);

    let insertedCount = 0;
    for (const idea of ideas) {
      try {
        await db.insert(startupIdeasTable).values(idea);
        insertedCount++;
      } catch (err) {
        logger.warn({ err, title: idea.title }, "Failed to insert idea, may be duplicate");
      }
    }

    await db
      .update(scrapeJobsTable)
      .set({
        status: "completed",
        completedAt: new Date(),
        ideasFound: insertedCount,
        signalsCollected: signals.length,
      })
      .where(eq(scrapeJobsTable.id, job.id));

    logger.info({ jobId: job.id, ideasFound: insertedCount, signals: signals.length }, "Scrape pipeline complete");
  } catch (err) {
    await db
      .update(scrapeJobsTable)
      .set({
        status: "failed",
        completedAt: new Date(),
        errorMessage: err instanceof Error ? err.message : String(err),
      })
      .where(eq(scrapeJobsTable.id, job.id));
    throw err;
  }
}

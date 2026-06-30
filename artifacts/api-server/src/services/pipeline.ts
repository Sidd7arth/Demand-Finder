import { db } from "@workspace/db";
import { scrapeJobsTable, startupIdeasTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "../lib/logger";
import { collectSignals } from "./scraper";
import { analyzeSignals } from "./ai-analyzer";

export async function runFullScrape(): Promise<{ jobId: number; ideasFound: number; signalsCollected: number }> {
  const today = new Date().toISOString().split("T")[0];

  const [job] = await db
    .insert(scrapeJobsTable)
    .values({ status: "running", startedAt: new Date() })
    .returning();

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
    return { jobId: job.id, ideasFound: insertedCount, signalsCollected: signals.length };
  } catch (err) {
    logger.error({ err, jobId: job.id }, "Scrape pipeline failed");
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

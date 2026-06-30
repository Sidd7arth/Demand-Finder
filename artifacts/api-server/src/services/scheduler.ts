import cron from "node-cron";
import { logger } from "../lib/logger";
import { runFullScrape } from "./pipeline";

let isRunning = false;

export function startScheduler(): void {
  // 6:00 AM IST = 00:30 UTC every day
  cron.schedule("30 0 * * *", async () => {
    if (isRunning) {
      logger.warn("Scrape already running, skipping scheduled run");
      return;
    }
    logger.info("Scheduled 6AM IST scrape starting");
    isRunning = true;
    try {
      await runFullScrape();
    } finally {
      isRunning = false;
    }
  }, { timezone: "UTC" });

  logger.info("Scheduler started — daily scrape at 6:00 AM IST (00:30 UTC)");
}

export function getIsRunning(): boolean {
  return isRunning;
}

export function setIsRunning(val: boolean): void {
  isRunning = val;
}

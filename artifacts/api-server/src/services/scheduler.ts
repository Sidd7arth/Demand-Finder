import cron from "node-cron";
import { logger } from "../lib/logger";
import { startScrape } from "./pipeline";

export function startScheduler(): void {
  // 6:00 AM IST = 00:30 UTC every day.
  cron.schedule("30 0 * * *", () => {
    void startScrape().catch((err) => logger.error({ err }, "Could not start scheduled scrape"));
  }, { timezone: "UTC" });

  logger.info("Scheduler started for 6:00 AM IST (00:30 UTC)");
}

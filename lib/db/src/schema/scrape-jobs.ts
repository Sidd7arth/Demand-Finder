import { pgTable, serial, text, integer, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const scrapeStatusEnum = pgEnum("scrape_status", ["running", "completed", "failed"]);

export const scrapeJobsTable = pgTable("scrape_jobs", {
  id: serial("id").primaryKey(),
  status: scrapeStatusEnum("status").notNull().default("running"),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
  ideasFound: integer("ideas_found"),
  signalsCollected: integer("signals_collected"),
  errorMessage: text("error_message"),
});

export const insertScrapeJobSchema = createInsertSchema(scrapeJobsTable).omit({ id: true });
export type InsertScrapeJob = z.infer<typeof insertScrapeJobSchema>;
export type ScrapeJob = typeof scrapeJobsTable.$inferSelect;

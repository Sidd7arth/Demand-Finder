import { pgTable, serial, text, integer, boolean, timestamp, date, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const startupIdeasTable = pgTable("startup_ideas", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  problem: text("problem").notNull(),
  solution: text("solution").notNull(),
  demandScore: integer("demand_score").notNull().default(0),
  competitionScore: integer("competition_score").notNull().default(50),
  searchVolumeEstimate: integer("search_volume_estimate").notNull().default(0),
  audienceSizeEstimate: integer("audience_size_estimate").notNull().default(0),
  sources: jsonb("sources").notNull().default([]),
  competitorStartups: jsonb("competitor_startups").notNull().default([]),
  hasCompetitors: boolean("has_competitors").notNull().default(false),
  tags: jsonb("tags").notNull().default([]),
  ideaDate: date("idea_date").notNull(),
  signalCount: integer("signal_count").notNull().default(1),
  revenuePotential: text("revenue_potential").default("Unknown"),
  buildTime: text("build_time").default("1-2 months"),
  targetCustomer: text("target_customer").default("Founders"),
  buildAngle: text("build_angle").default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertStartupIdeaSchema = createInsertSchema(startupIdeasTable).omit({ id: true, createdAt: true });
export type InsertStartupIdea = z.infer<typeof insertStartupIdeaSchema>;
export type StartupIdea = typeof startupIdeasTable.$inferSelect;

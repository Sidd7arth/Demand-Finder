import { pgTable, serial, integer, text, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { startupIdeasTable } from "./ideas";

export const progressStatusEnum = pgEnum("progress_status", [
  "exploring",
  "validating",
  "building",
  "launched",
  "dropped",
]);

export const savedIdeasTable = pgTable("saved_ideas", {
  id: serial("id").primaryKey(),
  ideaId: integer("idea_id")
    .notNull()
    .references(() => startupIdeasTable.id, { onDelete: "cascade" }),
  notes: text("notes"),
  progressStatus: progressStatusEnum("progress_status").notNull().default("exploring"),
  priority: integer("priority").notNull().default(3),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertSavedIdeaSchema = createInsertSchema(savedIdeasTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertSavedIdea = z.infer<typeof insertSavedIdeaSchema>;
export type SavedIdea = typeof savedIdeasTable.$inferSelect;

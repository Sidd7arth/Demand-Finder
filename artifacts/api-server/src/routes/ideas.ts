import { Router } from "express";
import { db, startupIdeasTable, savedIdeasTable } from "@workspace/db";
import { desc, eq, sql, and, isNull, not } from "drizzle-orm";
import {
  ListIdeasQueryParams,
  GetIdeaParams,
} from "@workspace/api-zod";
import { logger } from "../lib/logger";

const router = Router();

router.get("/ideas/today", async (req, res) => {
  try {
    const today = new Date().toISOString().split("T")[0];
    const ideas = await db
      .select()
      .from(startupIdeasTable)
      .where(eq(startupIdeasTable.ideaDate, today))
      .orderBy(
        sql`${startupIdeasTable.hasCompetitors} ASC`,
        desc(startupIdeasTable.demandScore)
      )
      .limit(5);

    const savedRows = await db.select().from(savedIdeasTable);
    const savedMap = new Map(savedRows.map((s) => [s.ideaId, s.id]));

    const enriched = ideas.map((idea) => ({
      ...idea,
      sources: idea.sources ?? [],
      competitorStartups: idea.competitorStartups ?? [],
      tags: idea.tags ?? [],
      isSaved: savedMap.has(idea.id),
      savedIdeaId: savedMap.get(idea.id) ?? null,
    }));

    res.json({ ideas: enriched, total: enriched.length });
  } catch (err) {
    logger.error({ err }, "GET /ideas/today failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/ideas/dates", async (_req, res) => {
  try {
    const rows = await db
      .selectDistinct({ ideaDate: startupIdeasTable.ideaDate })
      .from(startupIdeasTable)
      .orderBy(desc(startupIdeasTable.ideaDate));
    res.json({ dates: rows.map((r) => r.ideaDate) });
  } catch (err) {
    logger.error({ err }, "GET /ideas/dates failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/ideas", async (req, res) => {
  try {
    const query = ListIdeasQueryParams.safeParse(req.query);
    const limit: number = (query.success ? query.data.limit : undefined) ?? 20;
    const offset: number = (query.success ? query.data.offset : undefined) ?? 0;
    const sort: string = (query.success ? query.data.sort : undefined) ?? "demand";
    const competitorFree: boolean | undefined = query.success ? query.data.competitor_free : undefined;
    const date: string | undefined = query.success ? query.data.date : undefined;

    const conditions = [];
    if (date) conditions.push(eq(startupIdeasTable.ideaDate, date));
    if (competitorFree) conditions.push(eq(startupIdeasTable.hasCompetitors, false));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    let orderBy;
    if (sort === "demand") orderBy = [sql`${startupIdeasTable.hasCompetitors} ASC`, desc(startupIdeasTable.demandScore)];
    else if (sort === "competition") orderBy = [startupIdeasTable.competitionScore];
    else if (sort === "search_volume") orderBy = [desc(startupIdeasTable.searchVolumeEstimate)];
    else orderBy = [desc(startupIdeasTable.createdAt)];

    const [ideas, countResult] = await Promise.all([
      db.select().from(startupIdeasTable)
        .where(whereClause)
        .orderBy(...orderBy)
        .limit(limit)
        .offset(offset),
      db.select({ count: sql<number>`count(*)` }).from(startupIdeasTable).where(whereClause),
    ]);

    const savedRows = await db.select().from(savedIdeasTable);
    const savedMap = new Map(savedRows.map((s) => [s.ideaId, s.id]));

    const enriched = ideas.map((idea) => ({
      ...idea,
      sources: idea.sources ?? [],
      competitorStartups: idea.competitorStartups ?? [],
      tags: idea.tags ?? [],
      isSaved: savedMap.has(idea.id),
      savedIdeaId: savedMap.get(idea.id) ?? null,
    }));

    res.json({ ideas: enriched, total: Number(countResult[0]?.count ?? 0) });
  } catch (err) {
    logger.error({ err }, "GET /ideas failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/ideas/:id", async (req, res) => {
  try {
    const params = GetIdeaParams.safeParse({ id: Number(req.params.id) });
    if (!params.success) return void res.status(400).json({ error: "Invalid id" });

    const [idea] = await db
      .select()
      .from(startupIdeasTable)
      .where(eq(startupIdeasTable.id, params.data.id));

    if (!idea) return void res.status(404).json({ error: "Not found" });

    const [saved] = await db
      .select()
      .from(savedIdeasTable)
      .where(eq(savedIdeasTable.ideaId, idea.id));

    res.json({
      ...idea,
      sources: idea.sources ?? [],
      competitorStartups: idea.competitorStartups ?? [],
      tags: idea.tags ?? [],
      isSaved: !!saved,
      savedIdeaId: saved?.id ?? null,
    });
  } catch (err) {
    logger.error({ err }, "GET /ideas/:id failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

import { Router } from "express";
import { db, savedIdeasTable, startupIdeasTable } from "@workspace/db";
import { eq, desc, sql } from "drizzle-orm";
import { SaveIdeaBody, UpdateSavedIdeaParams, UpdateSavedIdeaBody, DeleteSavedIdeaParams } from "@workspace/api-zod";
import { logger } from "../lib/logger";

const router = Router();

router.get("/dashboard", async (_req, res) => {
  try {
    const saved = await db
      .select()
      .from(savedIdeasTable)
      .orderBy(desc(savedIdeasTable.priority), desc(savedIdeasTable.createdAt));

    const ideaIds = saved.map((s) => s.ideaId);
    if (ideaIds.length === 0) return void res.json({ saved_ideas: [], total: 0 });

    const ideas = await db
      .select()
      .from(startupIdeasTable)
      .where(sql`${startupIdeasTable.id} = ANY(${ideaIds})`);

    const ideasMap = new Map(ideas.map((i) => [i.id, i]));

    const result = saved.map((s) => {
      const idea = ideasMap.get(s.ideaId);
      return {
        ...s,
        idea: idea
          ? {
              ...idea,
              sources: idea.sources ?? [],
              competitorStartups: idea.competitorStartups ?? [],
              tags: idea.tags ?? [],
              isSaved: true,
              savedIdeaId: s.id,
            }
          : null,
      };
    }).filter((s) => s.idea !== null);

    res.json({ saved_ideas: result, total: result.length });
  } catch (err) {
    logger.error({ err }, "GET /dashboard failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/dashboard", async (req, res) => {
  try {
    const body = SaveIdeaBody.safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: "Invalid body" });

    const [idea] = await db
      .select()
      .from(startupIdeasTable)
      .where(eq(startupIdeasTable.id, body.data.idea_id));

    if (!idea) return void res.status(404).json({ error: "Idea not found" });

    const [saved] = await db
      .insert(savedIdeasTable)
      .values({
        ideaId: body.data.idea_id,
        notes: body.data.notes ?? null,
        progressStatus: (body.data.progress_status as "exploring" | "validating" | "building" | "launched" | "dropped") ?? "exploring",
        priority: body.data.priority ?? 3,
      })
      .returning();

    res.status(201).json({
      ...saved,
      idea: {
        ...idea,
        sources: idea.sources ?? [],
        competitorStartups: idea.competitorStartups ?? [],
        tags: idea.tags ?? [],
        isSaved: true,
        savedIdeaId: saved.id,
      },
    });
  } catch (err) {
    logger.error({ err }, "POST /dashboard failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/dashboard/:id", async (req, res) => {
  try {
    const params = UpdateSavedIdeaParams.safeParse({ id: Number(req.params.id) });
    if (!params.success) return void res.status(400).json({ error: "Invalid id" });

    const body = UpdateSavedIdeaBody.safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: "Invalid body" });

    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (body.data.notes !== undefined) updates.notes = body.data.notes;
    if (body.data.progress_status !== undefined) updates.progressStatus = body.data.progress_status;
    if (body.data.priority !== undefined) updates.priority = body.data.priority;

    const [updated] = await db
      .update(savedIdeasTable)
      .set(updates)
      .where(eq(savedIdeasTable.id, params.data.id))
      .returning();

    if (!updated) return void res.status(404).json({ error: "Not found" });

    const [idea] = await db
      .select()
      .from(startupIdeasTable)
      .where(eq(startupIdeasTable.id, updated.ideaId));

    res.json({
      ...updated,
      idea: idea
        ? {
            ...idea,
            sources: idea.sources ?? [],
            competitorStartups: idea.competitorStartups ?? [],
            tags: idea.tags ?? [],
            isSaved: true,
            savedIdeaId: updated.id,
          }
        : null,
    });
  } catch (err) {
    logger.error({ err }, "PATCH /dashboard/:id failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/dashboard/:id", async (req, res) => {
  try {
    const params = DeleteSavedIdeaParams.safeParse({ id: Number(req.params.id) });
    if (!params.success) return void res.status(400).json({ error: "Invalid id" });

    await db.delete(savedIdeasTable).where(eq(savedIdeasTable.id, params.data.id));
    res.status(204).send();
  } catch (err) {
    logger.error({ err }, "DELETE /dashboard/:id failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

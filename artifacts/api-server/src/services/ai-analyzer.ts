import { openrouter } from "@workspace/integrations-openrouter-ai";
import { logger } from "../lib/logger";
import type { RawSignal } from "./scraper";
import type { InsertStartupIdea } from "@workspace/db";

const MODEL = "google/gemini-3.5-flash";

interface AnalyzedIdea {
  title: string;
  problem: string;
  solution: string;
  demandScore: number;
  competitionScore: number;
  searchVolumeEstimate: number;
  audienceSizeEstimate: number;
  hasCompetitors: boolean;
  competitorStartups: Array<{ name: string; url: string; status: "active" | "dead" | "unknown"; description: string | null }>;
  tags: string[];
  revenuePotential: string;
  buildTime: string;
  targetCustomer: string;
  buildAngle: string;
  sourceIndices: number[];
}

export async function analyzeSignals(signals: RawSignal[], date: string): Promise<InsertStartupIdea[]> {
  if (signals.length === 0) return [];

  const signalList = signals
    .slice(0, 80)
    .map((s, i) => `[${i}] [${s.platform.toUpperCase()}] ${s.title}\n${s.content?.slice(0, 200) || ""}`)
    .join("\n\n---\n\n");

  const prompt = `You are a startup analyst. Analyze these ${signals.length} signals from Reddit, Product Hunt, and other sources. Find recurring problems people are complaining about or wishing existed.

SIGNALS:
${signalList}

Your task:
1. Identify 5-8 distinct startup opportunities from these signals
2. Group similar signals together (do not create duplicate ideas)
3. For each idea, check if well-known startups already solve it
4. Score each opportunity
5. Estimate revenue potential, build time, target customer, and suggest a concrete build angle

Return ONLY valid JSON, no markdown, no explanation:
{
  "ideas": [
    {
      "title": "Short catchy name for the startup idea (5 words max)",
      "problem": "Clear 2-sentence description of the problem people face",
      "solution": "Clear 2-sentence description of what the startup would build",
      "demandScore": 0-100,
      "competitionScore": 0-100,
      "searchVolumeEstimate": monthly_search_volume_number,
      "audienceSizeEstimate": potential_audience_size_number,
      "hasCompetitors": true/false,
      "competitorStartups": [
        {"name": "CompanyName", "url": "https://...", "status": "active|dead|unknown", "description": "one line"}
      ],
      "tags": ["tag1", "tag2", "tag3"],
      "revenuePotential": "$X-YK MRR",
      "buildTime": "X-Y weeks MVP",
      "targetCustomer": "Short description of ideal first customer",
      "buildAngle": "1-2 sentence concrete description of how to approach building this — tech stack hint, distribution channel, or go-to-market angle",
      "sourceIndices": [0, 3, 7]
    }
  ]
}

Scoring guide:
- demandScore: Based on engagement (upvotes) and how many signals mention this. 80+ = very high demand
- competitionScore: 0 = no competitors (amazing opportunity), 100 = saturated market. Lower = better opportunity
- searchVolumeEstimate: Realistic monthly Google searches for the core problem
- audienceSizeEstimate: Number of people who face this problem globally
- hasCompetitors: true only if you know of active startups solving this EXACT problem
- revenuePotential: e.g. "$2K-10K MRR", "$50K-200K MRR", "$1M+ ARR" — be realistic based on audience and pricing
- buildTime: e.g. "2-3 weeks MVP", "4-6 weeks MVP", "2-3 months" — solo founder realistic timeline
- targetCustomer: e.g. "SMB founders", "Freelance designers", "Enterprise DevOps teams"
- buildAngle: Concrete approach — e.g. "Build a Notion plugin + standalone SaaS. Launch on indie hackers. Charge $29/mo."
- Put competitor-free ideas (hasCompetitors: false) at the start of the array`;

  try {
    const response = await openrouter.chat.completions.create({
      model: MODEL,
      max_tokens: 8192,
      messages: [{ role: "user", content: prompt }],
    });

    const content = response.choices[0]?.message?.content ?? "";
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      logger.error({ content }, "AI response had no JSON");
      return [];
    }

    const parsed = JSON.parse(jsonMatch[0]) as { ideas: AnalyzedIdea[] };
    const ideas: InsertStartupIdea[] = parsed.ideas.map((idea) => {
      const usedSignals = (idea.sourceIndices || [])
        .filter((i) => i >= 0 && i < signals.length)
        .map((i) => signals[i]);

      const sources = usedSignals.map((s) => ({
        url: s.url,
        platform: s.platform,
        title: s.title,
        snippet: s.content?.slice(0, 200),
        engagement: s.engagement,
      }));

      return {
        title: idea.title,
        problem: idea.problem,
        solution: idea.solution,
        demandScore: Math.min(100, Math.max(0, idea.demandScore ?? 50)),
        competitionScore: Math.min(100, Math.max(0, idea.competitionScore ?? 50)),
        searchVolumeEstimate: idea.searchVolumeEstimate ?? 0,
        audienceSizeEstimate: idea.audienceSizeEstimate ?? 0,
        hasCompetitors: idea.hasCompetitors ?? false,
        competitorStartups: idea.competitorStartups ?? [],
        tags: idea.tags ?? [],
        revenuePotential: idea.revenuePotential ?? "$5K-50K MRR",
        buildTime: idea.buildTime ?? "4-6 weeks MVP",
        targetCustomer: idea.targetCustomer ?? "Early-stage founders",
        buildAngle: idea.buildAngle ?? "",
        ideaDate: date,
        signalCount: usedSignals.length || 1,
        sources,
      };
    });

    logger.info({ count: ideas.length }, "AI analysis complete");
    return ideas;
  } catch (err) {
    logger.error({ err }, "AI analysis failed");
    return [];
  }
}

export async function checkCompetitors(title: string, problem: string): Promise<{ hasCompetitors: boolean; competitors: Array<{ name: string; url: string; status: "active" | "dead" | "unknown"; description: string | null }> }> {
  const prompt = `Does any existing startup or product solve this exact problem?

Title: ${title}
Problem: ${problem}

Reply with ONLY valid JSON:
{"hasCompetitors": true/false, "competitors": [{"name":"", "url":"", "status":"active|dead|unknown", "description":""}]}

Only include competitors you are confident exist. If unsure, set hasCompetitors to false.`;

  try {
    const response = await openrouter.chat.completions.create({
      model: MODEL,
      max_tokens: 1024,
      messages: [{ role: "user", content: prompt }],
    });
    const content = response.choices[0]?.message?.content ?? "{}";
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return { hasCompetitors: false, competitors: [] };
    return JSON.parse(jsonMatch[0]);
  } catch {
    return { hasCompetitors: false, competitors: [] };
  }
}

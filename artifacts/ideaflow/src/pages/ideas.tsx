import { useState } from "react";
import Layout from "@/components/layout";
import IdeaCard from "@/components/idea-card";
import { useListIdeas, useGetIdeaDates } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const SORT_OPTIONS = [
  { value: "demand", label: "Top Demand" },
  { value: "competition", label: "Least Competition" },
  { value: "search_volume", label: "Search Volume" },
  { value: "date", label: "Newest" },
] as const;

export default function IdeasPage() {
  const [selectedDate, setSelectedDate] = useState<string | undefined>(undefined);
  const [competitorFree, setCompetitorFree] = useState(false);
  const [sort, setSort] = useState("demand");
  const [page, setPage] = useState(0);
  const limit = 10;

  const { data: datesData } = useGetIdeaDates();
  const { data, isLoading } = useListIdeas({
    date: selectedDate,
    competitor_free: competitorFree || undefined,
    sort: sort as "demand" | "competition" | "search_volume" | "date",
    limit,
    offset: page * limit,
  });

  const ideas = data?.ideas ?? [];
  const total = data?.total ?? 0;
  const dates = datesData?.dates ?? [];

  return (
    <Layout>
      <div className="mb-6">
        <p className="text-[10px] font-mono text-muted-foreground/70 uppercase tracking-widest mb-1.5">Idea Library</p>
        <div className="flex items-baseline justify-between">
          <h1 className="text-2xl font-bold text-foreground">Browse All Ideas</h1>
          <span className="text-sm text-muted-foreground font-mono">
            {total} idea{total !== 1 ? "s" : ""}
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 mb-6 items-center p-3 bg-card border border-border rounded-lg">
        <select
          value={selectedDate ?? ""}
          onChange={(e) => { setSelectedDate(e.target.value || undefined); setPage(0); }}
          className="text-sm bg-background border border-border text-foreground rounded-md px-3 py-1.5 font-mono focus:outline-none focus:border-primary/60 focus:ring-1 focus:ring-primary/30"
        >
          <option value="">All Dates</option>
          {dates.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>

        <div className="flex items-center gap-1 rounded-md border border-border overflow-hidden">
          {SORT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => { setSort(opt.value); setPage(0); }}
              className={cn(
                "text-xs px-3 py-1.5 font-medium transition-all",
                sort === opt.value
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-secondary"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <button
          onClick={() => { setCompetitorFree(!competitorFree); setPage(0); }}
          className={cn(
            "text-xs px-3 py-1.5 rounded-md border font-semibold transition-all ml-auto",
            competitorFree
              ? "border-primary/50 text-primary bg-primary/10"
              : "border-border text-muted-foreground hover:text-foreground hover:border-primary/30"
          )}
        >
          {competitorFree ? "✦ No Competitors" : "All Ideas"}
        </button>
      </div>

      {/* Ideas list */}
      {isLoading ? (
        <div className="space-y-4">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-56 rounded-xl" />
          ))}
        </div>
      ) : ideas.length === 0 ? (
        <div className="border border-dashed border-border rounded-xl p-16 text-center bg-card/30">
          <p className="text-2xl mb-3">🔭</p>
          <p className="text-lg font-bold text-foreground mb-2">No ideas found</p>
          <p className="text-sm text-muted-foreground">Try changing filters or run a scrape.</p>
        </div>
      ) : (
        <>
          <div className="space-y-4">
            {ideas.map((idea) => (
              <IdeaCard
                key={idea.id}
                showDate
                idea={{
                  ...idea,
                  sources: (idea.sources as { url: string; platform: string; title: string; snippet?: string; engagement: number }[]) ?? [],
                  tags: (idea.tags as string[]) ?? [],
                  revenuePotential: idea.revenuePotential as string | null,
                  buildTime: idea.buildTime as string | null,
                  targetCustomer: idea.targetCustomer as string | null,
                  buildAngle: idea.buildAngle as string | null,
                  isSaved: idea.isSaved ?? false,
                  savedIdeaId: idea.savedIdeaId ?? null,
                }}
              />
            ))}
          </div>

          {/* Pagination */}
          {total > limit && (
            <div className="flex items-center justify-between mt-6 pt-4 border-t border-border">
              <button
                onClick={() => setPage(Math.max(0, page - 1))}
                disabled={page === 0}
                className="text-sm px-4 py-2 border border-border rounded-lg text-muted-foreground disabled:opacity-30 hover:text-foreground hover:border-primary/40 transition-all"
              >
                ← Previous
              </button>
              <span className="text-xs font-mono text-muted-foreground">
                {page * limit + 1}–{Math.min((page + 1) * limit, total)} of {total}
              </span>
              <button
                onClick={() => setPage(page + 1)}
                disabled={(page + 1) * limit >= total}
                className="text-sm px-4 py-2 border border-border rounded-lg text-muted-foreground disabled:opacity-30 hover:text-foreground hover:border-primary/40 transition-all"
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}
    </Layout>
  );
}

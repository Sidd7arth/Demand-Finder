import { useState } from "react";
import Layout from "@/components/layout";
import IdeaCard from "@/components/idea-card";
import { useListIdeas, useGetIdeaDates } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";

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
        <p className="text-xs font-mono text-muted-foreground uppercase tracking-widest mb-1">Idea Library</p>
        <h1 className="text-2xl font-bold text-foreground">Browse All Ideas</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {total} idea{total !== 1 ? "s" : ""} found
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6 items-center">
        <select
          value={selectedDate ?? ""}
          onChange={(e) => {
            setSelectedDate(e.target.value || undefined);
            setPage(0);
          }}
          className="text-sm bg-card border border-border text-foreground rounded px-3 py-1.5 font-mono focus:outline-none focus:border-primary/60"
        >
          <option value="">All Dates</option>
          {dates.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>

        <select
          value={sort}
          onChange={(e) => { setSort(e.target.value); setPage(0); }}
          className="text-sm bg-card border border-border text-foreground rounded px-3 py-1.5 font-mono focus:outline-none focus:border-primary/60"
        >
          <option value="demand">Sort: Demand</option>
          <option value="competition">Sort: Competition</option>
          <option value="search_volume">Sort: Search Volume</option>
          <option value="date">Sort: Date</option>
        </select>

        <button
          onClick={() => { setCompetitorFree(!competitorFree); setPage(0); }}
          className={`text-sm px-3 py-1.5 rounded border font-medium transition-all ${
            competitorFree
              ? "border-primary/60 text-primary bg-primary/10"
              : "border-border text-muted-foreground hover:text-foreground"
          }`}
        >
          {competitorFree ? "Competitor-Free Only" : "All Ideas"}
        </button>
      </div>

      {/* Ideas list */}
      {isLoading ? (
        <div className="space-y-4">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-48 rounded-lg" />
          ))}
        </div>
      ) : ideas.length === 0 ? (
        <div className="border border-dashed border-border rounded-lg p-16 text-center">
          <p className="text-lg font-semibold text-foreground mb-2">No ideas found</p>
          <p className="text-sm text-muted-foreground">Try changing filters or run a scrape to generate ideas.</p>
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
                  competitorStartups: (idea.competitorStartups as []) ?? [],
                  tags: (idea.tags as string[]) ?? [],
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
                className="text-sm px-4 py-2 border border-border rounded text-muted-foreground disabled:opacity-40 hover:text-foreground hover:border-primary/40 transition-all"
              >
                Previous
              </button>
              <span className="text-xs font-mono text-muted-foreground">
                {page * limit + 1}–{Math.min((page + 1) * limit, total)} of {total}
              </span>
              <button
                onClick={() => setPage(page + 1)}
                disabled={(page + 1) * limit >= total}
                className="text-sm px-4 py-2 border border-border rounded text-muted-foreground disabled:opacity-40 hover:text-foreground hover:border-primary/40 transition-all"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </Layout>
  );
}

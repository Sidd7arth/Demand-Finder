import Layout from "@/components/layout";
import IdeaCard from "@/components/idea-card";
import { useGetTodayIdeas, useGetStats, useTriggerScrape } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetTodayIdeasQueryKey, getGetStatsQueryKey, getListScrapeJobsQueryKey } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatISTDate(isoDate: string): string {
  return new Date(isoDate + "T00:00:00+05:30").toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

export default function HomePage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const today = new Date().toISOString().split("T")[0];

  const { data: todayData, isLoading: ideasLoading } = useGetTodayIdeas();
  const { data: stats, isLoading: statsLoading } = useGetStats();
  const { mutateAsync: triggerScrape, isPending: isTriggeringScript } = useTriggerScrape();

  const handleScrape = async () => {
    try {
      await triggerScrape({});
      toast({ title: "Scrape started", description: "New ideas will appear in a few minutes." });
      setTimeout(() => {
        qc.invalidateQueries({ queryKey: getGetTodayIdeasQueryKey() });
        qc.invalidateQueries({ queryKey: getGetStatsQueryKey() });
        qc.invalidateQueries({ queryKey: getListScrapeJobsQueryKey() });
      }, 3000);
    } catch {
      toast({ title: "Failed to start scrape", variant: "destructive" });
    }
  };

  const ideas = todayData?.ideas ?? [];

  return (
    <Layout>
      {/* Page header */}
      <div className="mb-8">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-mono text-muted-foreground uppercase tracking-widest mb-1">
              Daily Brief
            </p>
            <h1 className="text-2xl font-bold text-foreground">{formatISTDate(today)}</h1>
            <p className="text-sm text-muted-foreground mt-1">
              AI-curated startup opportunities from Reddit and Product Hunt
            </p>
          </div>
          <button
            onClick={handleScrape}
            disabled={isTriggeringScript}
            className="text-sm font-medium border border-border text-muted-foreground px-4 py-2 rounded hover:border-primary/40 hover:text-primary transition-all"
          >
            {isTriggeringScript ? "Running..." : "Run Scrape"}
          </button>
        </div>

        {/* Stats bar */}
        {!statsLoading && stats && (
          <div className="mt-6 grid gap-3" style={{ gridTemplateColumns: "repeat(4, 1fr)" }}>
            <StatCell label="Today's Ideas" value={stats.total_ideas_today} highlight />
            <StatCell label="Competitor-Free" value={stats.competitor_free_ideas} />
            <StatCell label="Total Ideas" value={stats.total_ideas} />
            <StatCell
              label="Next Scrape"
              value={formatDate(stats.next_scrape).split(",").slice(0, 2).join(",")}
              small
            />
          </div>
        )}
        {statsLoading && (
          <div className="mt-6 grid gap-3" style={{ gridTemplateColumns: "repeat(4, 1fr)" }}>
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-16 rounded-lg" />
            ))}
          </div>
        )}
      </div>

      {/* Ideas feed */}
      {ideasLoading ? (
        <div className="space-y-4">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-48 rounded-lg" />
          ))}
        </div>
      ) : ideas.length === 0 ? (
        <div className="border border-dashed border-border rounded-lg p-16 text-center">
          <p className="text-lg font-semibold text-foreground mb-2">No ideas yet for today</p>
          <p className="text-sm text-muted-foreground mb-6">
            Run a scrape to collect signals from Reddit and Product Hunt and generate startup ideas.
          </p>
          <button
            onClick={handleScrape}
            disabled={isTriggeringScript}
            className="inline-flex items-center gap-2 bg-primary text-primary-foreground font-semibold text-sm px-6 py-2.5 rounded hover:opacity-90 transition-opacity disabled:opacity-60"
          >
            {isTriggeringScript ? "Starting..." : "Run First Scrape"}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {ideas.map((idea, i) => (
            <IdeaCard
              key={idea.id}
              idea={{
                ...idea,
                sources: (idea.sources as { url: string; platform: string; title: string; snippet?: string; engagement: number }[]) ?? [],
                competitorStartups: (idea.competitorStartups as []) ?? [],
                tags: (idea.tags as string[]) ?? [],
                isSaved: idea.isSaved ?? false,
                savedIdeaId: idea.savedIdeaId ?? null,
              }}
              rank={i + 1}
            />
          ))}
        </div>
      )}
    </Layout>
  );
}

function StatCell({
  label,
  value,
  highlight = false,
  small = false,
}: {
  label: string;
  value: string | number;
  highlight?: boolean;
  small?: boolean;
}) {
  return (
    <div className={`border rounded-lg p-3 ${highlight ? "border-primary/30 bg-primary/5" : "border-border bg-card"}`}>
      <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-1">{label}</p>
      <p className={`font-mono font-bold ${small ? "text-sm" : "text-xl"} ${highlight ? "text-primary" : "text-foreground"}`}>
        {value}
      </p>
    </div>
  );
}

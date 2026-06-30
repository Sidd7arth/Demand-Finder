import Layout from "@/components/layout";
import IdeaCard from "@/components/idea-card";
import { useGetTodayIdeas, useGetStats, useTriggerScrape } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetTodayIdeasQueryKey, getGetStatsQueryKey, getListScrapeJobsQueryKey } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";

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
  const { mutateAsync: triggerScrape, isPending: isTriggering } = useTriggerScrape();

  const handleScrape = async () => {
    try {
      await triggerScrape({});
      toast({ title: "Scrape started", description: "New ideas appear in ~3 minutes." });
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
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-mono text-primary/70 uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              Daily Brief
            </p>
            <h1 className="text-2xl font-bold text-foreground">{formatISTDate(today)}</h1>
            <p className="text-sm text-muted-foreground mt-1">
              AI-curated startup opportunities · Reddit + Product Hunt
            </p>
          </div>
          <button
            onClick={handleScrape}
            disabled={isTriggering}
            className="flex-shrink-0 text-sm font-semibold border border-border text-muted-foreground px-4 py-2 rounded-lg hover:border-primary/50 hover:text-primary transition-all disabled:opacity-50"
          >
            {isTriggering ? "Running..." : "⟳ Run Scrape"}
          </button>
        </div>

        {/* Stats bar */}
        {!statsLoading && stats && (
          <div className="mt-5 grid gap-3" style={{ gridTemplateColumns: "repeat(4, 1fr)" }}>
            <StatCell label="Today's Ideas" value={String(stats.total_ideas_today)} accent />
            <StatCell label="Competitor-Free" value={String(stats.competitor_free_ideas)} />
            <StatCell label="Total Stored" value={String(stats.total_ideas)} />
            <StatCell
              label="Next Scrape"
              value={formatDate(stats.next_scrape).split(",").slice(0, 2).join(",")}
              small
            />
          </div>
        )}
        {statsLoading && (
          <div className="mt-5 grid gap-3" style={{ gridTemplateColumns: "repeat(4, 1fr)" }}>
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
            <Skeleton key={i} className="h-56 rounded-xl" />
          ))}
        </div>
      ) : ideas.length === 0 ? (
        <div className="border border-dashed border-border rounded-xl p-16 text-center bg-card/30">
          <p className="text-3xl mb-4">🔍</p>
          <p className="text-lg font-bold text-foreground mb-2">No ideas yet for today</p>
          <p className="text-sm text-muted-foreground mb-6 max-w-xs mx-auto">
            Run a scrape to collect signals from Reddit and Product Hunt and generate startup ideas.
          </p>
          <button
            onClick={handleScrape}
            disabled={isTriggering}
            className="inline-flex items-center gap-2 bg-primary text-primary-foreground font-bold text-sm px-6 py-2.5 rounded-lg hover:opacity-90 transition-opacity disabled:opacity-60"
          >
            {isTriggering ? "Starting..." : "⟳ Run First Scrape"}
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
                tags: (idea.tags as string[]) ?? [],
                revenuePotential: idea.revenuePotential as string | null,
                buildTime: idea.buildTime as string | null,
                targetCustomer: idea.targetCustomer as string | null,
                buildAngle: idea.buildAngle as string | null,
                isSaved: idea.isSaved ?? false,
                savedIdeaId: idea.savedIdeaId ?? null,
              }}
              rank={i + 1}
            />
          ))}

          <div className="text-center pt-4">
            <Link href="/ideas">
              <span className="text-sm text-muted-foreground hover:text-primary transition-colors cursor-pointer font-medium">
                Browse all ideas →
              </span>
            </Link>
          </div>
        </div>
      )}
    </Layout>
  );
}

function StatCell({
  label,
  value,
  accent = false,
  small = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
  small?: boolean;
}) {
  return (
    <div
      className={`border rounded-lg px-4 py-3 ${
        accent
          ? "border-primary/25 bg-primary/5"
          : "border-border bg-card"
      }`}
    >
      <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground/70 mb-1">{label}</p>
      <p
        className={`font-mono font-bold leading-none ${
          small ? "text-sm" : "text-xl"
        } ${accent ? "text-primary" : "text-foreground"}`}
      >
        {value}
      </p>
    </div>
  );
}

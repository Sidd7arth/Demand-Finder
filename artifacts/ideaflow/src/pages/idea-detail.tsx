import { Link } from "wouter";
import Layout from "@/components/layout";
import { ScoreBar } from "@/components/score-bar";
import { useGetIdea, useSaveIdea, useDeleteSavedIdea } from "@workspace/api-client-react";
import { getGetIdeaQueryKey, getListSavedIdeasQueryKey, getGetTodayIdeasQueryKey, getListIdeasQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";

interface IdeaDetailPageProps {
  params: { id: string };
}

const PLATFORM_LABELS: Record<string, string> = {
  reddit: "Reddit",
  product_hunt: "Product Hunt",
  twitter: "Twitter/X",
  google_trends: "Google Trends",
  web: "Web",
};

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return n.toString();
}

export default function IdeaDetailPage({ params }: IdeaDetailPageProps) {
  const id = Number(params.id);
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: idea, isLoading, error } = useGetIdea(id, {
    query: { enabled: !!id && !Number.isNaN(id), queryKey: getGetIdeaQueryKey(id) },
  });

  const { mutateAsync: saveIdea, isPending: isSaving } = useSaveIdea();
  const { mutateAsync: deleteIdea, isPending: isUnsaving } = useDeleteSavedIdea();

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: getGetIdeaQueryKey(id) });
    qc.invalidateQueries({ queryKey: getListSavedIdeasQueryKey() });
    qc.invalidateQueries({ queryKey: getGetTodayIdeasQueryKey() });
    qc.invalidateQueries({ queryKey: getListIdeasQueryKey() });
  };

  const handleSave = async () => {
    if (!idea) return;
    try {
      if (idea.isSaved && idea.savedIdeaId) {
        await deleteIdea({ params: { id: idea.savedIdeaId } });
        toast({ title: "Removed from dashboard" });
      } else {
        await saveIdea({ data: { idea_id: idea.id } });
        toast({ title: "Saved to dashboard" });
      }
      invalidateAll();
    } catch {
      toast({ title: "Action failed", variant: "destructive" });
    }
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="space-y-6">
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-32" />
          <Skeleton className="h-48" />
        </div>
      </Layout>
    );
  }

  if (error || !idea) {
    return (
      <Layout>
        <div className="text-center py-16">
          <p className="text-muted-foreground">Idea not found.</p>
          <Link href="/ideas">
            <span className="text-primary text-sm mt-2 inline-block hover:underline cursor-pointer">
              Back to ideas
            </span>
          </Link>
        </div>
      </Layout>
    );
  }

  const sources = (idea.sources as { url: string; platform: string; title: string; snippet?: string; engagement: number }[]) ?? [];
  const tags = (idea.tags as string[]) ?? [];
  const competitors = (idea.competitorStartups as { name: string; url: string; status: string; description: string | null }[]) ?? [];

  return (
    <Layout>
      {/* Back */}
      <Link href="/ideas">
        <span className="text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer font-mono uppercase tracking-wider mb-6 inline-block">
          Back to Ideas
        </span>
      </Link>

      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-8">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-3">
            {!idea.hasCompetitors && (
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest bg-primary/15 text-primary border border-primary/30 px-2.5 py-1 rounded">
                No Competitors
              </span>
            )}
            <span className="text-xs font-mono text-muted-foreground">{idea.ideaDate}</span>
          </div>
          <h1 className="text-3xl font-bold text-foreground mb-2">{idea.title}</h1>
          <div className="flex flex-wrap gap-2">
            {tags.map((tag) => (
              <span key={tag} className="text-xs bg-secondary text-secondary-foreground px-2 py-0.5 rounded font-medium">
                {tag}
              </span>
            ))}
          </div>
        </div>
        <button
          onClick={handleSave}
          disabled={isSaving || isUnsaving}
          className={`flex-shrink-0 text-sm font-semibold px-5 py-2.5 rounded border transition-all ${
            idea.isSaved
              ? "border-primary/40 text-primary bg-primary/10 hover:bg-destructive/10 hover:text-destructive hover:border-destructive/40"
              : "border-primary text-primary-foreground bg-primary hover:opacity-90"
          }`}
        >
          {isSaving || isUnsaving ? "..." : idea.isSaved ? "Saved" : "Save to Dashboard"}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: main content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Problem */}
          <section className="border border-border rounded-lg p-5 bg-card">
            <h2 className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-3">The Problem</h2>
            <p className="text-foreground leading-relaxed">{idea.problem}</p>
          </section>

          {/* Solution */}
          <section className="border border-primary/20 rounded-lg p-5 bg-primary/5">
            <h2 className="text-[10px] font-mono uppercase tracking-widest text-primary/60 mb-3">The Opportunity</h2>
            <p className="text-foreground leading-relaxed">{idea.solution}</p>
          </section>

          {/* Sources */}
          {sources.length > 0 && (
            <section className="border border-border rounded-lg p-5 bg-card">
              <h2 className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-4">
                Signal Sources ({sources.length})
              </h2>
              <div className="space-y-3">
                {sources.map((src, i) => (
                  <a
                    key={i}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-start justify-between gap-3 group py-2 border-b border-border/50 last:border-0"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-[10px] font-mono font-bold text-muted-foreground uppercase">
                          {PLATFORM_LABELS[src.platform] ?? src.platform}
                        </span>
                        {src.engagement > 0 && (
                          <span className="text-[10px] font-mono text-primary">+{formatNumber(src.engagement)}</span>
                        )}
                      </div>
                      <p className="text-sm text-foreground group-hover:text-primary transition-colors truncate">{src.title}</p>
                      {src.snippet && (
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{src.snippet}</p>
                      )}
                    </div>
                    <span className="text-muted-foreground text-xs flex-shrink-0 group-hover:text-primary transition-colors mt-0.5">
                      Visit
                    </span>
                  </a>
                ))}
              </div>
            </section>
          )}

          {/* Competitors */}
          {competitors.length > 0 && (
            <section className="border border-border rounded-lg p-5 bg-card">
              <h2 className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-4">
                Known Competitors
              </h2>
              <div className="space-y-3">
                {competitors.map((c, i) => (
                  <div key={i} className="flex items-start justify-between gap-3">
                    <div>
                      <a href={c.url} target="_blank" rel="noopener noreferrer" className="font-medium text-foreground hover:text-primary transition-colors">
                        {c.name}
                      </a>
                      {c.description && (
                        <p className="text-xs text-muted-foreground mt-0.5">{c.description}</p>
                      )}
                    </div>
                    <span className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border flex-shrink-0 ${
                      c.status === "active"
                        ? "text-yellow-500 border-yellow-500/30 bg-yellow-500/10"
                        : c.status === "dead"
                        ? "text-muted-foreground border-border"
                        : "text-muted-foreground border-border"
                    }`}>
                      {c.status}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right: scores sidebar */}
        <div className="space-y-4">
          <div className="border border-border rounded-lg p-5 bg-card">
            <h2 className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-5">Scores</h2>
            <div className="space-y-5">
              <ScoreBar label="Demand Score" value={idea.demandScore} />
              <ScoreBar label="Opportunity Score" value={idea.competitionScore} invert />
            </div>
          </div>

          <div className="border border-border rounded-lg p-5 bg-card space-y-4">
            <h2 className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-4">Market Size</h2>
            <Metric label="Monthly Searches" value={formatNumber(idea.searchVolumeEstimate)} unit="/mo" />
            <Metric label="Potential Audience" value={formatNumber(idea.audienceSizeEstimate)} />
            <Metric label="Signals Detected" value={String(idea.signalCount)} />
          </div>
        </div>
      </div>
    </Layout>
  );
}

function Metric({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div>
      <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-0.5">{label}</p>
      <p className="font-mono font-bold text-lg text-foreground">
        {value}
        {unit && <span className="text-xs text-muted-foreground font-normal ml-1">{unit}</span>}
      </p>
    </div>
  );
}

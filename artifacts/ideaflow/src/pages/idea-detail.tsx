import { Link } from "wouter";
import Layout from "@/components/layout";
import { ScoreBar } from "@/components/score-bar";
import { TagPill } from "@/components/idea-card";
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
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-12 w-3/4" />
          <Skeleton className="h-20" />
          <Skeleton className="h-48" />
        </div>
      </Layout>
    );
  }

  if (error || !idea) {
    return (
      <Layout>
        <div className="text-center py-16">
          <p className="text-3xl mb-4">💡</p>
          <p className="text-muted-foreground mb-4">Idea not found.</p>
          <Link href="/ideas">
            <span className="text-primary text-sm hover:underline cursor-pointer">← Back to ideas</span>
          </Link>
        </div>
      </Layout>
    );
  }

  const sources = (idea.sources as { url: string; platform: string; title: string; snippet?: string; engagement: number }[]) ?? [];
  const tags = (idea.tags as string[]) ?? [];
  const competitors = (idea.competitorStartups as { name: string; url: string; status: string; description: string | null }[]) ?? [];
  const revenuePotential = idea.revenuePotential as string | null;
  const buildTime = idea.buildTime as string | null;
  const targetCustomer = idea.targetCustomer as string | null;
  const buildAngle = idea.buildAngle as string | null;

  return (
    <Layout>
      {/* Back */}
      <Link href="/ideas">
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer font-mono uppercase tracking-wider mb-6">
          ← Back
        </span>
      </Link>

      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-6">
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            {!idea.hasCompetitors && (
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest bg-primary/10 text-primary border border-primary/20 px-2.5 py-1 rounded-full">
                ✦ No Competitors
              </span>
            )}
            <span className="text-xs font-mono text-muted-foreground/60">{idea.ideaDate}</span>
            <span className="text-xs font-mono text-muted-foreground/40">·</span>
            <span className="text-xs font-mono text-muted-foreground/60">{idea.signalCount} signals</span>
          </div>
          <h1 className="text-3xl font-bold text-foreground mb-3 leading-tight">{idea.title}</h1>
          <div className="flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <TagPill key={tag} tag={tag} />
            ))}
          </div>
        </div>
        <button
          onClick={handleSave}
          disabled={isSaving || isUnsaving}
          className={`flex-shrink-0 text-sm font-bold px-5 py-2.5 rounded-lg border transition-all ${
            idea.isSaved
              ? "border-primary/40 text-primary bg-primary/10 hover:bg-destructive/10 hover:text-destructive hover:border-destructive/40"
              : "border-primary bg-primary text-primary-foreground hover:opacity-90"
          }`}
        >
          {isSaving || isUnsaving ? "···" : idea.isSaved ? "✓ Saved" : "Save"}
        </button>
      </div>

      {/* REVENUE / BUILD TIME / CUSTOMER big strip */}
      {(revenuePotential || buildTime || targetCustomer) && (
        <div className="mb-6 rounded-xl overflow-hidden border border-border bg-card" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)" }}>
          {revenuePotential && (
            <BigMetaCell label="REVENUE" value={revenuePotential} icon="$" accent />
          )}
          {buildTime && (
            <BigMetaCell label="BUILD TIME" value={buildTime} icon="⚡" border />
          )}
          {targetCustomer && (
            <BigMetaCell label="CUSTOMER" value={targetCustomer} icon="◎" border />
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: main content */}
        <div className="lg:col-span-2 space-y-5">
          {/* Problem */}
          <section className="border border-border rounded-xl p-5 bg-card">
            <SectionLabel>The Problem</SectionLabel>
            <p className="text-foreground leading-relaxed">{idea.problem}</p>
          </section>

          {/* Solution */}
          <section className="border border-primary/20 rounded-xl p-5 bg-primary/4">
            <SectionLabel color="primary">The Opportunity</SectionLabel>
            <p className="text-foreground leading-relaxed">{idea.solution}</p>
          </section>

          {/* Build Angle */}
          {buildAngle && (
            <section className="border border-amber-500/20 rounded-xl p-5 bg-amber-500/5">
              <SectionLabel color="amber">Build Angle</SectionLabel>
              <p className="text-foreground leading-relaxed">{buildAngle}</p>
            </section>
          )}

          {/* Sources */}
          {sources.length > 0 && (
            <section className="border border-border rounded-xl p-5 bg-card">
              <SectionLabel>Signal Sources ({sources.length})</SectionLabel>
              <div className="space-y-0 divide-y divide-border/50">
                {sources.map((src, i) => (
                  <a
                    key={i}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-start justify-between gap-3 group py-3"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-[10px] font-mono font-bold text-muted-foreground/70 uppercase tracking-wider">
                          {PLATFORM_LABELS[src.platform] ?? src.platform}
                        </span>
                        {src.engagement > 0 && (
                          <span className="text-[10px] font-mono text-primary font-bold">
                            +{formatNumber(src.engagement)}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-foreground group-hover:text-primary transition-colors truncate">{src.title}</p>
                      {src.snippet && (
                        <p className="text-xs text-muted-foreground/60 mt-0.5 line-clamp-1">{src.snippet}</p>
                      )}
                    </div>
                    <span className="text-muted-foreground/40 group-hover:text-primary text-xs flex-shrink-0 mt-1 transition-colors">→</span>
                  </a>
                ))}
              </div>
            </section>
          )}

          {/* Competitors */}
          {competitors.length > 0 && (
            <section className="border border-border rounded-xl p-5 bg-card">
              <SectionLabel>Known Competitors</SectionLabel>
              <div className="space-y-3">
                {competitors.map((c, i) => (
                  <div key={i} className="flex items-start justify-between gap-3">
                    <div>
                      <a
                        href={c.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-foreground hover:text-primary transition-colors"
                      >
                        {c.name}
                      </a>
                      {c.description && (
                        <p className="text-xs text-muted-foreground/70 mt-0.5">{c.description}</p>
                      )}
                    </div>
                    <span
                      className={`text-[9px] font-mono font-bold uppercase px-2 py-0.5 rounded-full border flex-shrink-0 ${
                        c.status === "active"
                          ? "text-amber-400 border-amber-400/30 bg-amber-400/10"
                          : "text-muted-foreground/60 border-border"
                      }`}
                    >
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
          <div className="border border-border rounded-xl p-5 bg-card">
            <SectionLabel>Scores</SectionLabel>
            <div className="space-y-5">
              <ScoreBar label="Demand Score" value={idea.demandScore} />
              <ScoreBar label="Opportunity" value={idea.competitionScore} invert />
            </div>
          </div>

          <div className="border border-border rounded-xl p-5 bg-card">
            <SectionLabel>Market Size</SectionLabel>
            <div className="space-y-4">
              <Metric label="Monthly Searches" value={formatNumber(idea.searchVolumeEstimate)} unit="/mo" />
              <Metric label="Potential Audience" value={formatNumber(idea.audienceSizeEstimate)} />
              <Metric label="Signals Detected" value={String(idea.signalCount)} />
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}

function SectionLabel({ children, color = "default" }: { children: React.ReactNode; color?: "default" | "primary" | "amber" }) {
  const cls =
    color === "primary"
      ? "text-primary/60"
      : color === "amber"
      ? "text-amber-400/70"
      : "text-muted-foreground/60";
  return (
    <h2 className={`text-[9px] font-mono uppercase tracking-widest mb-3 ${cls}`}>{children}</h2>
  );
}

function BigMetaCell({ label, value, icon, accent = false, border = false }: {
  label: string;
  value: string;
  icon: string;
  accent?: boolean;
  border?: boolean;
}) {
  return (
    <div className={`px-5 py-4 ${border ? "border-l border-border" : ""} ${accent ? "bg-primary/5" : ""}`}>
      <p className={`text-[9px] font-mono font-bold uppercase tracking-widest mb-1.5 ${accent ? "text-primary/60" : "text-muted-foreground/60"}`}>
        {icon} {label}
      </p>
      <p className={`text-base font-bold ${accent ? "text-primary" : "text-foreground"}`}>{value}</p>
    </div>
  );
}

function Metric({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div>
      <p className="text-[9px] font-mono uppercase tracking-wider text-muted-foreground/60 mb-0.5">{label}</p>
      <p className="font-mono font-bold text-lg text-foreground leading-none">
        {value}
        {unit && <span className="text-xs text-muted-foreground font-normal ml-1">{unit}</span>}
      </p>
    </div>
  );
}

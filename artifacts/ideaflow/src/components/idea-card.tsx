import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { ScoreBar } from "./score-bar";
import { useSaveIdea, useDeleteSavedIdea } from "@workspace/api-client-react";
import { getListSavedIdeasQueryKey, getGetTodayIdeasQueryKey, getListIdeasQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

interface Source {
  url: string;
  platform: string;
  title: string;
  snippet?: string;
  engagement: number;
}

interface Idea {
  id: number;
  title: string;
  problem: string;
  solution: string;
  demandScore: number;
  competitionScore: number;
  searchVolumeEstimate: number;
  audienceSizeEstimate: number;
  hasCompetitors: boolean;
  tags: string[];
  ideaDate: string;
  signalCount: number;
  sources: Source[];
  isSaved: boolean;
  savedIdeaId: number | null;
}

interface IdeaCardProps {
  idea: Idea;
  rank?: number;
  showDate?: boolean;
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

export default function IdeaCard({ idea, rank, showDate = false }: IdeaCardProps) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [, navigate] = useLocation();
  const { mutateAsync: saveIdea, isPending: isSaving } = useSaveIdea();
  const { mutateAsync: deleteIdea, isPending: isUnsaving } = useDeleteSavedIdea();

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: getListSavedIdeasQueryKey() });
    qc.invalidateQueries({ queryKey: getGetTodayIdeasQueryKey() });
    qc.invalidateQueries({ queryKey: getListIdeasQueryKey() });
  };

  const handleSave = async (e: React.MouseEvent) => {
    e.stopPropagation();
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

  const handleCardClick = () => {
    navigate(`/ideas/${idea.id}`);
  };

  return (
    <div
      className={cn(
        "border rounded-lg overflow-hidden transition-all hover:border-border/80",
        idea.hasCompetitors
          ? "border-border bg-card"
          : "border-primary/30 bg-card"
      )}
    >
      {/* Clickable body */}
      <div
        className="p-5 cursor-pointer"
        onClick={handleCardClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === "Enter" && handleCardClick()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {rank !== undefined && (
              <span className="text-xs font-mono text-muted-foreground w-5 flex-shrink-0">
                #{rank}
              </span>
            )}
            <h3 className="font-semibold text-foreground text-base leading-tight truncate">
              {idea.title}
            </h3>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {!idea.hasCompetitors && (
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest bg-primary/15 text-primary border border-primary/30 px-2 py-0.5 rounded">
                No Competitors
              </span>
            )}
            {showDate && (
              <span className="text-xs text-muted-foreground font-mono">{idea.ideaDate}</span>
            )}
          </div>
        </div>

        {/* Problem */}
        <p className="text-sm text-muted-foreground leading-relaxed mb-4 line-clamp-2">
          {idea.problem}
        </p>

        {/* Scores */}
        <div className="grid grid-cols-2 gap-4 mb-4">
          <ScoreBar label="Demand" value={idea.demandScore} />
          <ScoreBar label="Opportunity" value={idea.competitionScore} invert />
        </div>

        {/* Stats row */}
        <div className="flex items-center gap-4 text-xs text-muted-foreground font-mono mb-4">
          <span title="Monthly search volume">
            {formatNumber(idea.searchVolumeEstimate)}/mo searches
          </span>
          <span className="text-border">|</span>
          <span title="Audience size">
            {formatNumber(idea.audienceSizeEstimate)} audience
          </span>
          <span className="text-border">|</span>
          <span title="Signal count">
            {idea.signalCount} {idea.signalCount === 1 ? "signal" : "signals"}
          </span>
        </div>

        {/* Tags */}
        {idea.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {idea.tags.map((tag) => (
              <span
                key={tag}
                className="text-[11px] bg-secondary text-secondary-foreground px-2 py-0.5 rounded font-medium"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Non-clickable footer: sources + save */}
      <div className="px-5 pb-4 space-y-3">
        {/* Sources */}
        {idea.sources.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {idea.sources.slice(0, 4).map((src, i) => (
              <a
                key={i}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors border border-border/50 rounded px-2 py-0.5 hover:border-border"
                title={src.title}
              >
                <span className="font-medium">{PLATFORM_LABELS[src.platform] ?? src.platform}</span>
                {src.engagement > 0 && (
                  <span className="font-mono text-primary opacity-70">{formatNumber(src.engagement)}</span>
                )}
              </a>
            ))}
            {idea.sources.length > 4 && (
              <span className="text-[11px] text-muted-foreground px-2 py-0.5">
                +{idea.sources.length - 4} more
              </span>
            )}
          </div>
        )}

        {/* Save button */}
        <div className="flex justify-end">
          <button
            onClick={handleSave}
            disabled={isSaving || isUnsaving}
            className={cn(
              "text-xs font-medium px-3 py-1.5 rounded border transition-all",
              idea.isSaved
                ? "border-primary/40 text-primary hover:bg-destructive/10 hover:text-destructive hover:border-destructive/40"
                : "border-border text-muted-foreground hover:text-primary hover:border-primary/40"
            )}
          >
            {isSaving || isUnsaving ? "..." : idea.isSaved ? "Saved" : "Save to Dashboard"}
          </button>
        </div>
      </div>
    </div>
  );
}

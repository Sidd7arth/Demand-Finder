import { cn } from "@/lib/utils";
import { ScoreBar } from "./score-bar";
import { useSaveIdea, useDeleteSavedIdea } from "@workspace/api-client-react";
import { getListSavedIdeasQueryKey, getGetTodayIdeasQueryKey, getListIdeasQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";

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
  revenuePotential?: string | null;
  buildTime?: string | null;
  targetCustomer?: string | null;
  buildAngle?: string | null;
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
  product_hunt: "PH",
  twitter: "Twitter/X",
  google_trends: "Trends",
  web: "Web",
};

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return n.toString();
}

const TAG_COLORS = [
  { bg: "rgba(16,185,129,0.12)", color: "#34d399", border: "rgba(16,185,129,0.25)" },
  { bg: "rgba(59,130,246,0.12)", color: "#60a5fa", border: "rgba(59,130,246,0.25)" },
  { bg: "rgba(139,92,246,0.12)", color: "#a78bfa", border: "rgba(139,92,246,0.25)" },
  { bg: "rgba(245,158,11,0.12)", color: "#fbbf24", border: "rgba(245,158,11,0.25)" },
  { bg: "rgba(244,63,94,0.12)", color: "#fb7185", border: "rgba(244,63,94,0.25)" },
  { bg: "rgba(6,182,212,0.12)", color: "#22d3ee", border: "rgba(6,182,212,0.25)" },
  { bg: "rgba(217,70,239,0.12)", color: "#e879f9", border: "rgba(217,70,239,0.25)" },
  { bg: "rgba(249,115,22,0.12)", color: "#fb923c", border: "rgba(249,115,22,0.25)" },
];

function tagStyle(tag: string) {
  let hash = 0;
  for (let i = 0; i < tag.length; i++) hash = (hash * 31 + tag.charCodeAt(i)) | 0;
  return TAG_COLORS[Math.abs(hash) % TAG_COLORS.length];
}

export function TagPill({ tag, size = "sm" }: { tag: string; size?: "xs" | "sm" }) {
  const s = tagStyle(tag);
  return (
    <span
      style={{ background: s.bg, color: s.color, borderColor: s.border }}
      className={cn(
        "border rounded-full font-medium inline-block",
        size === "xs" ? "text-[10px] px-2 py-0.5" : "text-xs px-2.5 py-0.5"
      )}
    >
      {tag}
    </span>
  );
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

  const handleCardClick = () => navigate(`/ideas/${idea.id}`);

  return (
    <div
      className={cn(
        "group rounded-xl overflow-hidden transition-all duration-200 border",
        idea.hasCompetitors
          ? "border-border bg-card hover:border-border/60 hover:shadow-lg hover:shadow-black/20"
          : "border-primary/25 bg-card hover:border-primary/45 hover:shadow-lg hover:shadow-primary/5"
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
        {/* Header row */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            {rank !== undefined && (
              <span className="text-xs font-mono text-muted-foreground/60 w-5 flex-shrink-0 font-bold">
                {rank}
              </span>
            )}
            <h3 className="font-bold text-foreground text-base leading-snug group-hover:text-primary transition-colors">
              {idea.title}
            </h3>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {!idea.hasCompetitors && (
              <span className="text-[9px] font-mono font-bold uppercase tracking-widest bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 rounded-full">
                ✦ No Competitors
              </span>
            )}
            {showDate && (
              <span className="text-xs text-muted-foreground/60 font-mono">{idea.ideaDate}</span>
            )}
          </div>
        </div>

        {/* Problem */}
        <p className="text-sm text-muted-foreground leading-relaxed mb-4 line-clamp-2">
          {idea.problem}
        </p>

        {/* Score bars */}
        <div className="grid grid-cols-2 gap-4 mb-4">
          <ScoreBar label="Demand" value={idea.demandScore} />
          <ScoreBar label="Opportunity" value={idea.competitionScore} invert />
        </div>

        {/* REVENUE / BUILD TIME / CUSTOMER strip */}
        {(idea.revenuePotential || idea.buildTime || idea.targetCustomer) && (
          <div
            className="mb-4 rounded-lg overflow-hidden border border-border/60 bg-background/40"
            style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)" }}
          >
            {idea.revenuePotential && (
              <MetaCell label="REVENUE" value={idea.revenuePotential} icon="$" highlight />
            )}
            {idea.buildTime && (
              <MetaCell label="BUILD TIME" value={idea.buildTime} icon="⚡" border />
            )}
            {idea.targetCustomer && (
              <MetaCell label="CUSTOMER" value={idea.targetCustomer} icon="◎" border />
            )}
          </div>
        )}

        {/* Colorful tags */}
        {idea.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-1">
            {idea.tags.map((tag) => (
              <TagPill key={tag} tag={tag} />
            ))}
          </div>
        )}
      </div>

      {/* Footer: sources + stats + save */}
      <div className="px-5 pb-4 flex items-center justify-between gap-4 pt-3 border-t border-border/40">
        {/* Sources */}
        <div className="flex flex-wrap gap-1.5 flex-1 min-w-0">
          {idea.sources.slice(0, 3).map((src, i) => (
            <a
              key={i}
              href={src.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-1 text-[10px] text-muted-foreground/70 hover:text-foreground transition-colors border border-border/40 rounded-full px-2 py-0.5 hover:border-border font-mono"
              title={src.title}
            >
              {PLATFORM_LABELS[src.platform] ?? src.platform}
              {src.engagement > 0 && (
                <span className="text-primary/70 font-bold">+{formatNumber(src.engagement)}</span>
              )}
            </a>
          ))}
          {idea.sources.length > 3 && (
            <span className="text-[10px] text-muted-foreground/50 px-1 font-mono">
              +{idea.sources.length - 3}
            </span>
          )}
          <span className="text-[10px] text-muted-foreground/40 font-mono ml-1">
            {formatNumber(idea.searchVolumeEstimate)}/mo · {idea.signalCount} signals
          </span>
        </div>

        {/* Save */}
        <button
          onClick={handleSave}
          disabled={isSaving || isUnsaving}
          className={cn(
            "text-[11px] font-semibold px-3 py-1.5 rounded-full border transition-all flex-shrink-0",
            idea.isSaved
              ? "border-primary/40 text-primary bg-primary/8 hover:bg-destructive/10 hover:text-destructive hover:border-destructive/40"
              : "border-border text-muted-foreground hover:text-primary hover:border-primary/40 hover:bg-primary/5"
          )}
        >
          {isSaving || isUnsaving ? "···" : idea.isSaved ? "✓ Saved" : "Save"}
        </button>
      </div>
    </div>
  );
}

function MetaCell({
  label,
  value,
  icon,
  highlight = false,
  border = false,
}: {
  label: string;
  value: string;
  icon: string;
  highlight?: boolean;
  border?: boolean;
}) {
  return (
    <div
      className={cn(
        "px-3 py-2.5",
        border && "border-l border-border/60",
        highlight && "bg-primary/4"
      )}
    >
      <p className="text-[9px] font-mono font-bold uppercase tracking-widest text-muted-foreground/60 mb-1">
        {icon} {label}
      </p>
      <p className={cn(
        "text-xs font-semibold leading-tight",
        highlight ? "text-primary" : "text-foreground"
      )}>
        {value}
      </p>
    </div>
  );
}

import { useState } from "react";
import { Link } from "wouter";
import Layout from "@/components/layout";
import { ScoreBar } from "@/components/score-bar";
import { TagPill } from "@/components/idea-card";
import { useListSavedIdeas, useUpdateSavedIdea, useDeleteSavedIdea } from "@workspace/api-client-react";
import { getListSavedIdeasQueryKey, getGetTodayIdeasQueryKey, getListIdeasQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const STATUSES = ["exploring", "validating", "building", "launched", "dropped"] as const;
type Status = (typeof STATUSES)[number];

const STATUS_CONFIG: Record<Status, { color: string; label: string; emoji: string }> = {
  exploring: { color: "text-muted-foreground border-border/60 bg-secondary/40", label: "Exploring", emoji: "🔍" },
  validating: { color: "text-amber-400 border-amber-400/30 bg-amber-400/8", label: "Validating", emoji: "🧪" },
  building: { color: "text-blue-400 border-blue-400/30 bg-blue-400/8", label: "Building", emoji: "⚙️" },
  launched: { color: "text-primary border-primary/30 bg-primary/8", label: "Launched", emoji: "🚀" },
  dropped: { color: "text-rose-400 border-rose-400/30 bg-rose-400/8", label: "Dropped", emoji: "✕" },
};

interface IdeaType {
  id: number;
  title: string;
  problem: string;
  demandScore: number;
  competitionScore: number;
  searchVolumeEstimate: number;
  audienceSizeEstimate: number;
  hasCompetitors: boolean;
  ideaDate: string;
  tags: string[];
  revenuePotential?: string | null;
  buildTime?: string | null;
  targetCustomer?: string | null;
  buildAngle?: string | null;
}

interface SavedIdeaType {
  id: number;
  ideaId: number;
  notes: string | null;
  progressStatus: string;
  priority: number;
  createdAt: string;
  updatedAt: string;
  idea: IdeaType | null;
}

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return n.toString();
}

function SavedIdeaRow({ saved }: { saved: SavedIdeaType }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [notes, setNotes] = useState(saved.notes ?? "");
  const [editingNotes, setEditingNotes] = useState(false);
  const [localStatus, setLocalStatus] = useState<Status>((saved.progressStatus as Status) ?? "exploring");

  const { mutateAsync: updateSaved, isPending: isUpdating } = useUpdateSavedIdea();
  const { mutateAsync: deleteSaved, isPending: isDeleting } = useDeleteSavedIdea();

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: getListSavedIdeasQueryKey() });
    qc.invalidateQueries({ queryKey: getGetTodayIdeasQueryKey() });
    qc.invalidateQueries({ queryKey: getListIdeasQueryKey() });
  };

  const handleStatusChange = async (status: Status) => {
    setLocalStatus(status);
    try {
      await updateSaved({ params: { id: saved.id }, data: { progress_status: status } });
      invalidateAll();
    } catch {
      toast({ title: "Update failed", variant: "destructive" });
    }
  };

  const handleNotesSave = async () => {
    setEditingNotes(false);
    try {
      await updateSaved({ params: { id: saved.id }, data: { notes } });
    } catch {
      toast({ title: "Failed to save notes", variant: "destructive" });
    }
  };

  const handleDelete = async () => {
    try {
      await deleteSaved({ params: { id: saved.id } });
      toast({ title: "Removed from dashboard" });
      invalidateAll();
    } catch {
      toast({ title: "Failed to remove", variant: "destructive" });
    }
  };

  const idea = saved.idea;
  if (!idea) return null;
  const tags = (idea.tags as string[]) ?? [];

  return (
    <div className="border border-border rounded-xl bg-card overflow-hidden hover:border-border/80 transition-colors">
      {/* Main idea area */}
      <div className="p-5">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              {!idea.hasCompetitors && (
                <span className="text-[9px] font-mono font-bold uppercase tracking-widest bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 rounded-full">
                  ✦ No Competitors
                </span>
              )}
              <span className="text-xs font-mono text-muted-foreground/50">{idea.ideaDate}</span>
            </div>
            <Link href={`/ideas/${idea.id}`}>
              <h3 className="font-bold text-foreground text-lg leading-snug hover:text-primary transition-colors cursor-pointer mb-2">
                {idea.title}
              </h3>
            </Link>
            <p className="text-sm text-muted-foreground leading-relaxed line-clamp-2 mb-3">{idea.problem}</p>
          </div>
          <button
            onClick={handleDelete}
            disabled={isDeleting}
            className="text-xs text-muted-foreground/40 hover:text-rose-400 transition-colors flex-shrink-0 border border-transparent hover:border-rose-400/20 px-2 py-1 rounded"
          >
            {isDeleting ? "···" : "✕"}
          </button>
        </div>

        {/* Revenue / Build / Customer strip */}
        {(idea.revenuePotential || idea.buildTime || idea.targetCustomer) && (
          <div className="mb-4 rounded-lg overflow-hidden border border-border/60 bg-background/40" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)" }}>
            {idea.revenuePotential && (
              <div className="px-3 py-2 bg-primary/4">
                <p className="text-[9px] font-mono font-bold uppercase tracking-widest text-primary/60 mb-0.5">$ Revenue</p>
                <p className="text-xs font-semibold text-primary leading-tight">{idea.revenuePotential}</p>
              </div>
            )}
            {idea.buildTime && (
              <div className="px-3 py-2 border-l border-border/60">
                <p className="text-[9px] font-mono font-bold uppercase tracking-widest text-muted-foreground/60 mb-0.5">⚡ Build</p>
                <p className="text-xs font-semibold text-foreground leading-tight">{idea.buildTime}</p>
              </div>
            )}
            {idea.targetCustomer && (
              <div className="px-3 py-2 border-l border-border/60">
                <p className="text-[9px] font-mono font-bold uppercase tracking-widest text-muted-foreground/60 mb-0.5">◎ For</p>
                <p className="text-xs font-semibold text-foreground leading-tight">{idea.targetCustomer}</p>
              </div>
            )}
          </div>
        )}

        {/* Scores */}
        <div className="grid grid-cols-2 gap-4 mb-3">
          <ScoreBar label="Demand" value={idea.demandScore} />
          <ScoreBar label="Opportunity" value={idea.competitionScore} invert />
        </div>

        {/* Tags */}
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {tags.map((tag) => <TagPill key={tag} tag={tag} size="xs" />)}
          </div>
        )}
      </div>

      {/* Tracking footer */}
      <div className="border-t border-border/60 bg-background/20 px-5 py-4 space-y-4">
        {/* Status pills */}
        <div>
          <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground/50 mb-2">Progress</p>
          <div className="flex flex-wrap gap-1.5">
            {STATUSES.map((s) => {
              const cfg = STATUS_CONFIG[s];
              return (
                <button
                  key={s}
                  onClick={() => handleStatusChange(s)}
                  disabled={isUpdating}
                  className={cn(
                    "text-[10px] font-mono font-bold uppercase tracking-wider px-3 py-1 rounded-full border transition-all",
                    localStatus === s
                      ? cfg.color
                      : "text-muted-foreground/40 border-border/40 hover:border-border hover:text-muted-foreground"
                  )}
                >
                  {cfg.emoji} {cfg.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Notes */}
        <div>
          <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground/50 mb-2">Notes</p>
          {editingNotes ? (
            <div className="space-y-2">
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add notes about this idea..."
                className="w-full text-sm bg-secondary border border-border rounded-lg px-3 py-2 text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20 resize-none min-h-[70px]"
                autoFocus
              />
              <div className="flex gap-2">
                <button
                  onClick={handleNotesSave}
                  className="text-xs font-bold text-primary-foreground bg-primary px-3 py-1.5 rounded-lg hover:opacity-90"
                >
                  Save
                </button>
                <button
                  onClick={() => { setEditingNotes(false); setNotes(saved.notes ?? ""); }}
                  className="text-xs text-muted-foreground hover:text-foreground px-3 py-1.5"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setEditingNotes(true)}
              className="w-full text-left text-sm min-h-[36px] px-3 py-2 border border-dashed border-border/50 hover:border-border rounded-lg transition-colors"
            >
              <span className={notes ? "text-foreground/80" : "text-muted-foreground/40"}>
                {notes || "Click to add notes..."}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { data, isLoading } = useListSavedIdeas();
  const saved = (data?.saved_ideas ?? []) as SavedIdeaType[];

  const grouped = STATUSES.reduce((acc, s) => {
    acc[s] = saved.filter((i) => (i.progressStatus as Status) === s);
    return acc;
  }, {} as Record<Status, SavedIdeaType[]>);

  return (
    <Layout>
      <div className="mb-8">
        <p className="text-[10px] font-mono text-muted-foreground/70 uppercase tracking-widest mb-1.5">Personal</p>
        <div className="flex items-baseline justify-between">
          <h1 className="text-2xl font-bold text-foreground">Your Dashboard</h1>
          <span className="text-sm text-muted-foreground font-mono">
            {saved.length} saved idea{saved.length !== 1 ? "s" : ""}
          </span>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-72 rounded-xl" />)}
        </div>
      ) : saved.length === 0 ? (
        <div className="border border-dashed border-border rounded-xl p-16 text-center bg-card/30">
          <p className="text-3xl mb-4">📌</p>
          <p className="text-lg font-bold text-foreground mb-2">No saved ideas yet</p>
          <p className="text-sm text-muted-foreground mb-6 max-w-xs mx-auto">
            Save ideas from Today or Browse pages to track your progress.
          </p>
          <Link href="/">
            <span className="inline-flex items-center gap-2 bg-primary text-primary-foreground font-bold text-sm px-6 py-2.5 rounded-lg hover:opacity-90 cursor-pointer">
              View Today's Ideas
            </span>
          </Link>
        </div>
      ) : (
        <div className="space-y-10">
          {STATUSES.map((status) => {
            const items = grouped[status];
            if (items.length === 0) return null;
            const cfg = STATUS_CONFIG[status];
            return (
              <div key={status}>
                <div className="flex items-center gap-3 mb-4">
                  <span className={cn(
                    "text-[10px] font-mono font-bold uppercase tracking-widest px-3 py-1.5 rounded-full border",
                    cfg.color
                  )}>
                    {cfg.emoji} {cfg.label}
                  </span>
                  <span className="text-xs font-mono text-muted-foreground/50">
                    {items.length} idea{items.length !== 1 ? "s" : ""}
                  </span>
                </div>
                <div className="space-y-4">
                  {items.map((s) => <SavedIdeaRow key={s.id} saved={s} />)}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Layout>
  );
}

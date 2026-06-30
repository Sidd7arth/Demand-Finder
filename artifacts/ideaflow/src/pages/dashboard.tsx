import { useState } from "react";
import { Link } from "wouter";
import Layout from "@/components/layout";
import { ScoreBar } from "@/components/score-bar";
import { useListSavedIdeas, useUpdateSavedIdea, useDeleteSavedIdea } from "@workspace/api-client-react";
import { getListSavedIdeasQueryKey, getGetTodayIdeasQueryKey, getListIdeasQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const STATUSES = ["exploring", "validating", "building", "launched", "dropped"] as const;
type Status = (typeof STATUSES)[number];

const STATUS_COLORS: Record<Status, string> = {
  exploring: "text-muted-foreground border-border",
  validating: "text-yellow-500 border-yellow-500/40 bg-yellow-500/10",
  building: "text-blue-400 border-blue-400/40 bg-blue-400/10",
  launched: "text-primary border-primary/40 bg-primary/10",
  dropped: "text-red-500 border-red-500/40 bg-red-500/10",
};

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return n.toString();
}

interface IdeaType {
  id: number;
  title: string;
  problem: string;
  demandScore: number;
  competitionScore: number;
  searchVolumeEstimate: number;
  hasCompetitors: boolean;
  ideaDate: string;
  tags: string[];
  isSaved: boolean;
  savedIdeaId: number | null;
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
    <div className="border border-border rounded-lg bg-card overflow-hidden">
      {/* Top: idea info */}
      <div className="p-5">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              {!idea.hasCompetitors && (
                <span className="text-[10px] font-mono font-bold uppercase tracking-widest bg-primary/15 text-primary border border-primary/30 px-2 py-0.5 rounded">
                  No Competitors
                </span>
              )}
              <span className="text-xs font-mono text-muted-foreground">{idea.ideaDate}</span>
            </div>
            <Link href={`/ideas/${idea.id}`}>
              <h3 className="font-semibold text-foreground text-lg leading-snug hover:text-primary transition-colors cursor-pointer">
                {idea.title}
              </h3>
            </Link>
            <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{idea.problem}</p>
          </div>
          <button
            onClick={handleDelete}
            disabled={isDeleting}
            className="text-xs text-muted-foreground hover:text-destructive transition-colors flex-shrink-0 border border-transparent hover:border-destructive/30 px-2 py-1 rounded"
          >
            {isDeleting ? "..." : "Remove"}
          </button>
        </div>

        {/* Scores */}
        <div className="grid grid-cols-2 gap-4 mb-4">
          <ScoreBar label="Demand" value={idea.demandScore} />
          <ScoreBar label="Opportunity" value={idea.competitionScore} invert />
        </div>

        {/* Market stats */}
        <div className="flex items-center gap-4 text-xs text-muted-foreground font-mono mb-4">
          <span>{formatNumber(idea.searchVolumeEstimate)}/mo</span>
          <span className="text-border">|</span>
          <span>{formatNumber(idea.audienceSizeEstimate ?? 0)} audience</span>
        </div>

        {/* Tags */}
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {tags.map((tag) => (
              <span key={tag} className="text-[11px] bg-secondary text-secondary-foreground px-2 py-0.5 rounded font-medium">
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Bottom: tracking */}
      <div className="border-t border-border bg-background/30 px-5 py-4 space-y-4">
        {/* Status */}
        <div>
          <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-2">Progress</p>
          <div className="flex flex-wrap gap-2">
            {STATUSES.map((s) => (
              <button
                key={s}
                onClick={() => handleStatusChange(s)}
                disabled={isUpdating}
                className={cn(
                  "text-[11px] font-mono font-bold uppercase tracking-wider px-3 py-1 rounded border transition-all",
                  localStatus === s
                    ? STATUS_COLORS[s]
                    : "text-muted-foreground border-border hover:border-border/80 opacity-50 hover:opacity-80"
                )}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Notes */}
        <div>
          <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-2">Notes</p>
          {editingNotes ? (
            <div className="space-y-2">
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add notes about this idea..."
                className="w-full text-sm bg-secondary border border-border rounded px-3 py-2 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/60 resize-none min-h-[80px]"
                autoFocus
              />
              <div className="flex gap-2">
                <button
                  onClick={handleNotesSave}
                  className="text-xs font-medium text-primary-foreground bg-primary px-3 py-1.5 rounded hover:opacity-90"
                >
                  Save Notes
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
              className="w-full text-left text-sm text-muted-foreground hover:text-foreground transition-colors min-h-[36px] px-3 py-2 border border-dashed border-border hover:border-border/80 rounded"
            >
              {notes || "Click to add notes..."}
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
        <p className="text-xs font-mono text-muted-foreground uppercase tracking-widest mb-1">Personal</p>
        <h1 className="text-2xl font-bold text-foreground">Your Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {saved.length} saved idea{saved.length !== 1 ? "s" : ""}
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-64 rounded-lg" />)}
        </div>
      ) : saved.length === 0 ? (
        <div className="border border-dashed border-border rounded-lg p-16 text-center">
          <p className="text-lg font-semibold text-foreground mb-2">No saved ideas yet</p>
          <p className="text-sm text-muted-foreground mb-6">
            Save ideas from the Today or Browse pages to track them here.
          </p>
          <Link href="/">
            <span className="inline-flex items-center gap-2 bg-primary text-primary-foreground font-semibold text-sm px-6 py-2.5 rounded hover:opacity-90 transition-opacity cursor-pointer">
              View Today's Ideas
            </span>
          </Link>
        </div>
      ) : (
        <div className="space-y-10">
          {STATUSES.map((status) => {
            const items = grouped[status];
            if (items.length === 0) return null;
            return (
              <div key={status}>
                <div className="flex items-center gap-3 mb-4">
                  <h2 className={cn(
                    "text-xs font-mono font-bold uppercase tracking-widest px-2.5 py-1 rounded border",
                    STATUS_COLORS[status]
                  )}>
                    {status}
                  </h2>
                  <span className="text-xs font-mono text-muted-foreground">
                    {items.length} idea{items.length !== 1 ? "s" : ""}
                  </span>
                </div>
                <div className="space-y-4">
                  {items.map((saved) => (
                    <SavedIdeaRow key={saved.id} saved={saved} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Layout>
  );
}

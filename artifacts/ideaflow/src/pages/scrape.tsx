import { useEffect, useRef } from "react";
import Layout from "@/components/layout";
import { useListScrapeJobs, useTriggerScrape, useGetStats } from "@workspace/api-client-react";
import { getListScrapeJobsQueryKey, getGetStatsQueryKey, getGetTodayIdeasQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function duration(start: string, end: string | null): string {
  if (!end) return "—";
  const ms = new Date(end).getTime() - new Date(start).getTime();
  if (ms < 1000) return `${ms}ms`;
  const secs = Math.round(ms / 1000);
  if (secs < 60) return `${secs}s`;
  return `${Math.floor(secs / 60)}m ${secs % 60}s`;
}

export default function ScrapePage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const { data: jobsData, isLoading } = useListScrapeJobs({ limit: 20 }, {
    query: { queryKey: getListScrapeJobsQueryKey({ limit: 20 }) },
  });
  const { data: stats } = useGetStats();
  const { mutateAsync: triggerScrape, isPending: isTriggering } = useTriggerScrape();

  const jobs = jobsData?.jobs ?? [];
  const hasRunningJob = jobs.some((j) => j.status === "running");

  useEffect(() => {
    if (hasRunningJob) {
      intervalRef.current = setInterval(() => {
        qc.invalidateQueries({ queryKey: getListScrapeJobsQueryKey({ limit: 20 }) });
        qc.invalidateQueries({ queryKey: getGetStatsQueryKey() });
        qc.invalidateQueries({ queryKey: getGetTodayIdeasQueryKey() });
      }, 10_000);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [hasRunningJob, qc]);

  const handleTrigger = async () => {
    try {
      await triggerScrape({});
      toast({ title: "Scrape started", description: "This will take 2–4 minutes. Jobs refresh every 10s." });
      qc.invalidateQueries({ queryKey: getListScrapeJobsQueryKey({ limit: 20 }) });
    } catch {
      toast({ title: "Failed to start scrape", variant: "destructive" });
    }
  };

  return (
    <Layout>
      <div className="mb-8 flex items-start justify-between">
        <div>
          <p className="text-xs font-mono text-muted-foreground uppercase tracking-widest mb-1">System</p>
          <h1 className="text-2xl font-bold text-foreground">Scrape Jobs</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Automatic scrapes run daily at 6:00 AM IST. Run manually anytime.
          </p>
        </div>
        <button
          onClick={handleTrigger}
          disabled={isTriggering || hasRunningJob}
          className={cn(
            "text-sm font-semibold px-5 py-2.5 rounded border transition-all",
            hasRunningJob
              ? "border-yellow-500/40 text-yellow-500 bg-yellow-500/10 cursor-not-allowed"
              : "border-primary text-primary-foreground bg-primary hover:opacity-90 disabled:opacity-60"
          )}
        >
          {hasRunningJob ? "Scrape Running..." : isTriggering ? "Starting..." : "Run Scrape Now"}
        </button>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-8">
          <div className="border border-border rounded-lg p-4 bg-card">
            <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-1">Last Scrape</p>
            <p className="font-mono text-sm font-bold text-foreground">{formatDate(stats.last_scrape)}</p>
          </div>
          <div className="border border-border rounded-lg p-4 bg-card">
            <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-1">Next Scheduled</p>
            <p className="font-mono text-sm font-bold text-foreground">{formatDate(stats.next_scrape)}</p>
          </div>
          <div className="border border-border rounded-lg p-4 bg-card">
            <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-1">Sources</p>
            <p className="font-mono text-sm font-bold text-foreground">{(stats.platforms_scraped as string[]).join(", ")}</p>
          </div>
        </div>
      )}

      {/* Job history */}
      <div>
        <h2 className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-4">Job History</h2>

        {isLoading ? (
          <div className="space-y-3">
            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-16 rounded-lg" />)}
          </div>
        ) : jobs.length === 0 ? (
          <div className="border border-dashed border-border rounded-lg p-12 text-center">
            <p className="text-muted-foreground text-sm">No scrape jobs yet. Run your first scrape above.</p>
          </div>
        ) : (
          <div className="border border-border rounded-lg overflow-hidden bg-card">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary/50">
                  <th className="text-left px-4 py-3 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Status</th>
                  <th className="text-left px-4 py-3 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Started</th>
                  <th className="text-left px-4 py-3 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Duration</th>
                  <th className="text-left px-4 py-3 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Signals</th>
                  <th className="text-left px-4 py-3 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Ideas Found</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job, i) => (
                  <tr key={job.id} className={cn("border-b border-border last:border-0", i % 2 === 1 && "bg-secondary/10")}>
                    <td className="px-4 py-3">
                      <span className={cn(
                        "text-[10px] font-mono font-bold uppercase tracking-widest px-2 py-0.5 rounded border",
                        job.status === "completed" && "text-primary border-primary/30 bg-primary/10",
                        job.status === "running" && "text-yellow-500 border-yellow-500/30 bg-yellow-500/10",
                        job.status === "failed" && "text-destructive border-destructive/30 bg-destructive/10",
                      )}>
                        {job.status === "running" && (
                          <span className="inline-block w-1.5 h-1.5 rounded-full bg-yellow-500 animate-pulse mr-1" />
                        )}
                        {job.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                      {formatDate(job.startedAt)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                      {duration(job.startedAt, job.completedAt ?? null)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-foreground">
                      {job.signalsCollected ?? "—"}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-foreground font-bold">
                      {job.ideasFound != null ? (
                        <span className="text-primary">{job.ideasFound}</span>
                      ) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {hasRunningJob && (
              <div className="px-4 py-3 border-t border-border bg-yellow-500/5 text-xs font-mono text-yellow-500">
                Scrape in progress — page updates every 10 seconds
              </div>
            )}
          </div>
        )}

        {jobs.some((j) => j.errorMessage) && (
          <div className="mt-4 space-y-2">
            {jobs.filter((j) => j.errorMessage).map((j) => (
              <div key={j.id} className="border border-destructive/20 bg-destructive/5 rounded-lg p-3">
                <p className="text-xs font-mono text-destructive">
                  Job #{j.id} error: {j.errorMessage}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}

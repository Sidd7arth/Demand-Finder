import { cn } from "@/lib/utils";

interface ScoreBarProps {
  label: string;
  value: number;
  max?: number;
  invert?: boolean;
  className?: string;
}

export function ScoreBar({ label, value, max = 100, invert = false, className }: ScoreBarProps) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  const display = invert ? max - value : value;

  const getColor = () => {
    const v = invert ? (100 - pct) : pct;
    if (v >= 70) return "bg-primary";
    if (v >= 40) return "bg-yellow-500";
    return "bg-red-500";
  };

  return (
    <div className={cn("space-y-1", className)}>
      <div className="flex justify-between items-center">
        <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">{label}</span>
        <span className="text-xs font-mono font-bold text-foreground">{display}</span>
      </div>
      <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all", getColor())}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

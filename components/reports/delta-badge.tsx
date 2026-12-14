import { cn } from "@/lib/utils";

interface DeltaBadgeProps {
  /** Change in percent (or points, see `unit`); null = nothing to compare. */
  change: number | null;
  /** Whether a rise is good news (income, savings) or bad (expenses). */
  goodWhenUp: boolean;
  unit?: "%" | "pt";
  /** "pill" for KPI tiles, "text" for dense rows. */
  variant?: "pill" | "text";
  className?: string;
}

/** ▲/▼ change versus the previous period, coloured by whether it is good news. */
export function DeltaBadge({
  change,
  goodWhenUp,
  unit = "%",
  variant = "pill",
  className,
}: DeltaBadgeProps) {
  const rounded = change === null ? null : Math.round(change);
  const flat = rounded === 0;
  const good = rounded !== null && !flat && (rounded > 0) === goodWhenUp;

  const text =
    rounded === null
      ? "—"
      : flat
        ? `= 0${unit === "pt" ? " pt" : "%"}`
        : `${rounded > 0 ? "▲" : "▼"} ${Math.abs(rounded)}${unit === "pt" ? " pt" : "%"}`;

  const tone =
    rounded === null || flat
      ? variant === "pill"
        ? "bg-surface-2 text-muted-foreground"
        : "text-muted-foreground"
      : good
        ? variant === "pill"
          ? "bg-success-soft text-success"
          : "text-success"
        : variant === "pill"
          ? "bg-danger-soft text-danger"
          : "text-danger";

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center text-xs font-bold tabular-nums",
        variant === "pill" && "rounded-full px-2 py-0.5",
        tone,
        className
      )}
    >
      {text}
    </span>
  );
}

import { cn } from "@/lib/utils";

export type StatusTone = "success" | "neutral" | "danger" | "warning" | "info";

const TONE_STYLES: Record<StatusTone, { pill: string; dot: string }> = {
  success: {
    pill: "bg-success-subtle text-success-foreground",
    dot: "bg-success",
  },
  neutral: {
    pill: "bg-muted text-muted-foreground",
    dot: "bg-muted-foreground",
  },
  danger: {
    pill: "bg-danger-subtle text-danger-foreground",
    dot: "bg-danger",
  },
  warning: {
    pill: "bg-warning-subtle text-warning-foreground",
    dot: "bg-warning",
  },
  info: {
    pill: "bg-info-subtle text-info-foreground",
    dot: "bg-info",
  },
};

interface StatusBadgeProps {
  label: string;
  tone?: StatusTone;
  className?: string;
}

export function StatusBadge({
  label,
  tone = "neutral",
  className,
}: StatusBadgeProps) {
  const style = TONE_STYLES[tone];

  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full px-2 text-[12px] font-medium leading-[1.3] tracking-[0.01em] whitespace-nowrap shrink-0",
        style.pill,
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn("size-1.5 rounded-full shrink-0", style.dot)}
      />
      <span>{label}</span>
    </span>
  );
}

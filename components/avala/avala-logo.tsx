import Link from "next/link";
import { cn } from "@/lib/utils";
import { AvalaA, AvalaWordmark } from "@/components/avala/brand/avala-marks";

interface AvalaLogoProps {
  /** Alto en px de la A cuando showWordmark es false. */
  size?: number;
  /** true: wordmark «Avala». false: solo la A. */
  showWordmark?: boolean;
  subtitle?: string;
  href?: string;
  className?: string;
}

export function AvalaLogo({
  size = 28,
  showWordmark = true,
  subtitle,
  href,
  className,
}: AvalaLogoProps) {
  const inner = (
    <span
      className={cn("inline-flex items-center gap-2 select-none text-foreground", className)}
      role="img"
      aria-label={subtitle ? `Avala · ${subtitle}` : "Avala"}
    >
      {showWordmark ? <AvalaWordmark height={21} /> : <AvalaA height={size * 0.75} />}
      {showWordmark && subtitle && (
        <span
          aria-hidden="true"
          className="text-[17px] font-medium leading-[1.3] tracking-[-0.005em] text-muted-foreground"
        >
          · {subtitle}
        </span>
      )}
    </span>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="inline-flex items-center rounded-[var(--radius-xs)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {inner}
      </Link>
    );
  }

  return inner;
}

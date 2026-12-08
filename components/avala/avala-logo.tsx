import Link from "next/link";
import { cn } from "@/lib/utils";

interface AvalaLogoProps {
  size?: number;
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
    <span className={cn("inline-flex items-center gap-2 select-none", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/logo-avala.svg"
        alt="Avala"
        width={size}
        height={size}
        className="shrink-0 rounded-full dark:ring-1 dark:ring-border"
      />
      {showWordmark && (
        <span className="text-[17px] font-medium leading-[1.3] tracking-[-0.005em] text-foreground">
          {subtitle ? `Avala · ${subtitle}` : "Avala"}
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

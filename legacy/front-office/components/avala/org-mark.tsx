import { cn } from "@/lib/utils";

export type OrgMarkSize = "xs" | "sm" | "nav" | "md" | "lg" | "xl";

const SIZE_CLASSES: Record<OrgMarkSize, string> = {
  xs: "size-4 rounded-[6px] text-[8px]",
  sm: "size-5 rounded-[6px] text-[9px]",
  nav: "size-6 rounded-[7px] text-[10px]",
  md: "size-8 rounded-[9px] text-[11px]",
  lg: "size-[52px] rounded-[9px] text-[14px] font-medium",
  xl: "size-[88px] rounded-[16px] text-[30px] font-light tracking-[-0.02em]",
};

export function getAccentForeground(hexColor?: string | null): string {
  if (!hexColor) return "#ffffff";
  const hex = hexColor.replace("#", "");
  if (hex.length !== 6) return "#ffffff";
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.65 ? "#1c1c1a" : "#ffffff";
}

interface OrgMarkProps {
  name: string;
  accentColor?: string | null;
  initials?: string | null;
  logoUrl?: string | null;
  size?: OrgMarkSize;
  className?: string;
}

export function OrgMark({
  name,
  accentColor = "#2a2a28",
  initials,
  logoUrl,
  size = "xs",
  className,
}: OrgMarkProps) {
  const showInitials = size === "md" || size === "lg" || size === "xl";
  const resolvedInitials =
    initials?.trim() ||
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("");

  const bgColor = accentColor || "#2a2a28";
  const fgColor = getAccentForeground(bgColor);

  return (
    <span
      aria-hidden="true"
      style={{ backgroundColor: bgColor, color: fgColor }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden select-none leading-none",
        SIZE_CLASSES[size],
        className
      )}
    >
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl}
          alt={name}
          className="size-full object-cover"
        />
      ) : showInitials ? (
        <span>{resolvedInitials}</span>
      ) : null}
    </span>
  );
}

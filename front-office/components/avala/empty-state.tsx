import * as React from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center rounded-[var(--radius-xl)] border border-border bg-muted/60 px-6 py-12",
        className
      )}
    >
      <div className="size-12 rounded-full bg-popover border border-border flex items-center justify-center text-muted-foreground mb-4">
        {icon ?? <Search className="size-5" aria-hidden="true" />}
      </div>
      <h3 className="type-h3 text-foreground mb-1">{title}</h3>
      <p className="text-[14px] leading-[1.45] text-muted-foreground max-w-md mb-5">
        {description}
      </p>
      {action}
    </div>
  );
}

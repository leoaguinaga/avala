import * as React from "react";
import { cn } from "@/lib/utils";

export function GroupCard({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <section
      className={cn(
        "bg-muted border border-border rounded-[var(--radius-xl)] px-[5px] pb-[5px] flex flex-col w-full",
        className
      )}
      {...props}
    >
      {children}
    </section>
  );
}

export function GroupHeader({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-2 p-[10px] w-full",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function GroupList({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "bg-popover border border-border rounded-[var(--radius-md)] overflow-hidden divide-y divide-border w-full",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function GroupRow({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 px-4 py-3 w-full",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

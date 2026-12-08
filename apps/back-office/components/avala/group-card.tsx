import * as React from "react";
import { cn } from "@/lib/utils";

export function GroupCard({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <section
      className={cn(
        "bg-muted border-border flex w-full flex-col rounded-[var(--radius-xl)] border px-[5px] pb-[5px]",
        className,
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
      className={cn("flex w-full items-center justify-between gap-2 p-[10px]", className)}
      {...props}
    >
      {children}
    </div>
  );
}

export function GroupList({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "bg-popover border-border divide-border w-full divide-y overflow-hidden rounded-[var(--radius-md)] border",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function GroupRow({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex w-full items-center justify-between gap-3 px-4 py-3", className)}
      {...props}
    >
      {children}
    </div>
  );
}

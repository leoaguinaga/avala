"use client";

import * as React from "react";
import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import { cn } from "@/lib/utils";

function Switch({
  className,
  size = "default",
  ...props
}: SwitchPrimitive.Root.Props & { size?: "default" | "sm" }) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "peer inline-flex shrink-0 cursor-pointer items-center rounded-full border border-transparent p-[2px] outline-none transition-colors",
        size === "sm" ? "h-5 w-9" : "h-[26px] w-[44px]",
        "bg-input data-[checked]:bg-primary",
        "focus-visible:ring-ring focus-visible:ring-offset-popover focus-visible:ring-2 focus-visible:ring-offset-2",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(
          "bg-popover shadow-xs pointer-events-none block rounded-full ring-0 transition-transform",
          size === "sm"
            ? "size-4 translate-x-0 data-[checked]:translate-x-3.5"
            : "size-[22px] translate-x-0 data-[checked]:translate-x-[18px]",
        )}
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };

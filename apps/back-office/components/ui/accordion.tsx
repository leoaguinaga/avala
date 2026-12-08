"use client";

import * as React from "react";
import { Accordion as AccordionPrimitive } from "@base-ui/react/accordion";
import { Plus, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

function Accordion({ className, ...props }: AccordionPrimitive.Root.Props) {
  return (
    <AccordionPrimitive.Root
      data-slot="accordion"
      className={cn("divide-border w-full divide-y", className)}
      {...props}
    />
  );
}

function AccordionItem({ className, ...props }: AccordionPrimitive.Item.Props) {
  return (
    <AccordionPrimitive.Item
      data-slot="accordion-item"
      className={cn("w-full", className)}
      {...props}
    />
  );
}

function AccordionTrigger({ className, children, ...props }: AccordionPrimitive.Trigger.Props) {
  return (
    <AccordionPrimitive.Header className="flex">
      <AccordionPrimitive.Trigger
        data-slot="accordion-trigger"
        className={cn(
          "text-foreground hover:bg-muted/50 focus-visible:ring-ring group flex flex-1 cursor-pointer items-center justify-between gap-3 p-4 text-left text-[16px] font-normal leading-[1.5] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset",
          className,
        )}
        {...props}
      >
        <span className="flex-1">{children}</span>
        <span className="text-muted-foreground shrink-0" aria-hidden="true">
          <Plus className="block size-4 group-data-[panel-open]:hidden" />
          <Minus className="hidden size-4 group-data-[panel-open]:block" />
        </span>
      </AccordionPrimitive.Trigger>
    </AccordionPrimitive.Header>
  );
}

function AccordionContent({ className, children, ...props }: AccordionPrimitive.Panel.Props) {
  return (
    <AccordionPrimitive.Panel
      data-slot="accordion-content"
      className={cn(
        "text-muted-foreground overflow-hidden px-4 pb-4 pt-0 text-[14px] leading-[1.5]",
        className,
      )}
      {...props}
    >
      {children}
    </AccordionPrimitive.Panel>
  );
}

export { Accordion, AccordionItem, AccordionTrigger, AccordionContent };

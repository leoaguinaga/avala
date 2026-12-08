"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { GroupCard, GroupHeader, GroupList } from "@/components/avala/group-card";
import { LANDING_FAQS } from "@/features/landing/data/faqs";

export function LandingFaq() {
  return (
    <GroupCard>
      <GroupHeader>
        <span className="text-[14px] font-medium text-foreground">
          Preguntas frecuentes
        </span>
      </GroupHeader>
      <GroupList>
        <Accordion multiple>
          {LANDING_FAQS.map((item, idx) => (
            <AccordionItem key={item.question} value={`faq-${idx}`}>
              <AccordionTrigger>{item.question}</AccordionTrigger>
              <AccordionContent>{item.answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </GroupList>
    </GroupCard>
  );
}

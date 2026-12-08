"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

interface CourseEnrollCtaProps {
  orgSlug: string;
  courseSlug: string;
}

export function CourseEnrollCta({
  orgSlug,
  courseSlug,
}: CourseEnrollCtaProps) {
  return (
    <Link
      href={`/o/${orgSlug}/cursos/${courseSlug}/matricular`}
      className={buttonVariants({ className: "w-full" })}
    >
      <span>Solicitar matrícula</span>
      <ArrowRight className="size-4" aria-hidden="true" />
    </Link>
  );
}

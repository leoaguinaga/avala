"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { normalizeCertificateCode } from "@/lib/certificate-code";
import { cn } from "@/lib/utils";

interface VerificationSearchFormProps {
  initialValue?: string;
  label?: string;
  placeholder?: string;
  buttonLabel?: string;
  inline?: boolean;
  className?: string;
}

export function VerificationSearchForm({
  initialValue = "",
  label = "Código del certificado",
  placeholder = "AVL-7Q4K-2M9X",
  buttonLabel = "Verificar",
  inline = false,
  className,
}: VerificationSearchFormProps) {
  const router = useRouter();
  const [code, setCode] = React.useState(initialValue);
  const inputId = React.useId();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeCertificateCode(code);
    if (!normalized) return;
    router.push(`/v/${encodeURIComponent(normalized)}`);
  };

  return (
    <form onSubmit={handleSubmit} className={cn("w-full", className)}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-[14px] font-medium leading-[1.3] text-foreground mb-2"
        >
          {label}
        </label>
      )}
      <div
        className={cn(
          "flex gap-2.5",
          inline ? "flex-col sm:flex-row" : "flex-col"
        )}
      >
        <input
          id={inputId}
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          aria-label={label || "Código del certificado"}
          className={cn(
            "h-[46px] w-full rounded-[var(--radius-sm)] border border-input bg-popover px-3 font-mono text-[14px] font-medium text-foreground placeholder:text-disabled-foreground",
            "focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/25"
          )}
        />
        <Button type="submit" className={inline ? "sm:shrink-0" : "w-full"}>
          <Search className="size-4" aria-hidden="true" />
          <span>{buttonLabel}</span>
        </Button>
      </div>
    </form>
  );
}

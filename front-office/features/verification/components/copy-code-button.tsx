"use client";

import * as React from "react";
import { Copy, Check } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface CopyCodeButtonProps {
  code: string;
  className?: string;
}

export function CopyCodeButton({ code, className }: CopyCodeButtonProps) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success("Código copiado al portapapeles");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("No se pudo copiar el código");
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={`Copiar código ${code}`}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[var(--radius-xs)] px-2 py-1 font-mono text-[14px] font-medium text-foreground hover:bg-muted transition-colors cursor-pointer",
        className
      )}
    >
      <span>{code}</span>
      {copied ? (
        <Check className="size-3.5 text-success" aria-hidden="true" />
      ) : (
        <Copy className="size-3.5 text-muted-foreground" aria-hidden="true" />
      )}
    </button>
  );
}

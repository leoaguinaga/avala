"use client";

import * as React from "react";
import { Share2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ShareProfileButtonProps {
  slug: string;
  name: string;
  variant?: "default" | "secondary" | "icon";
  className?: string;
}

export function ShareProfileButton({
  slug,
  name,
  variant = "default",
  className,
}: ShareProfileButtonProps) {
  const handleShare = async () => {
    const shareUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/p/${slug}`
        : `https://avala.pe/p/${slug}`;

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `${name} — Certificados verificados en Avala`,
          url: shareUrl,
        });
        return;
      } catch (err) {
        // Si el usuario canceló no mostrar error; si falló, copiar al portapapeles
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Enlace del perfil copiado");
    } catch {
      toast.error("No se pudo copiar el enlace");
    }
  };

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={handleShare}
        aria-label="Compartir perfil"
        className={cn(
          "inline-flex size-10 items-center justify-center rounded-[var(--radius-sm)] text-foreground hover:bg-muted transition-colors cursor-pointer",
          className
        )}
      >
        <Upload className="size-5" aria-hidden="true" />
      </button>
    );
  }

  return (
    <Button
      type="button"
      variant={variant}
      onClick={handleShare}
      className={className}
    >
      <Share2 className="size-5" aria-hidden="true" />
      <span>Compartir perfil</span>
    </Button>
  );
}

"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/avala/site/icons";

export function CopyCode({ code }: { code: string }) {
  const [done, setDone] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  return (
    <button
      className={done ? "copy done" : "copy"}
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(code).catch(() => {});
        setDone(true);
        if (t.current) clearTimeout(t.current);
        t.current = setTimeout(() => setDone(false), 1600);
      }}
    >
      <span>
        <i>Copiar</i>
        <i>Copiado</i>
      </span>
      <span className="sr" aria-live="polite">{done ? "Código copiado" : ""}</span>
    </button>
  );
}

export function ShareVerification({ url }: { url: string }) {
  const [label, setLabel] = useState("Compartir verificación");
  return (
    <button
      className="btn btn-ghost btn-sm"
      type="button"
      onClick={async () => {
        if (navigator.share) {
          try {
            await navigator.share({ title: "Verificación de certificado", url });
          } catch {}
        } else {
          navigator.clipboard?.writeText(url).catch(() => {});
          setLabel("Enlace copiado");
          setTimeout(() => setLabel("Compartir verificación"), 1600);
        }
      }}
    >
      <Icon name="share" />
      {label}
    </button>
  );
}

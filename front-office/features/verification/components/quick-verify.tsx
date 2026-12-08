"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { normalizeCodeInput } from "./code-field";

/** Campo compacto que lleva a /v/[codigo]. */
export function QuickVerify({ id = "ver-code", buttonClass = "btn" }: { id?: string; buttonClass?: string }) {
  const router = useRouter();
  const [v, setV] = useState("");
  return (
    <form
      className="field"
      id="ver-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const c = normalizeCodeInput(v);
        router.push(c.length === 13 ? `/v/${c}` : "/v");
      }}
    >
      <label className="sr" htmlFor={id}>
        Código del certificado
      </label>
      <input id={id} placeholder="AVL-XXXX-XXXX" autoComplete="off" spellCheck={false} value={v} onChange={(e) => setV(normalizeCodeInput(e.target.value))} />
      <button className={buttonClass} type="submit">
        Verificar
      </button>
    </form>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

export function normalizeCodeInput(v: string): string {
  let s = v.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (s.startsWith("AVL")) s = s.slice(3);
  s = s.slice(0, 8);
  return s.length ? "AVL-" + s.slice(0, 4) + (s.length > 4 ? "-" + s.slice(4) : "") : "";
}

/** Campo AVL-XXXX-XXXX con formato en vivo, sacudida si falta algo y estado de consulta. */
export function CodeField({ id, label = "Verificar", defaultValue = "" }: { id: string; label?: string; defaultValue?: string }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(defaultValue);
  const [msg, setMsg] = useState<{ text: string; err: boolean }>({
    text: "El código tiene 8 letras y números. No importan los guiones.",
    err: false,
  });
  const [busy, setBusy] = useState(false);

  return (
    <>
      <form
        ref={formRef}
        className={busy ? "field busy" : "field"}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const code = normalizeCodeInput(value);
          if (code.replace(/-/g, "").length !== 11) {
            setMsg({ text: "Faltan caracteres: el código tiene 8 después de AVL.", err: true });
            const f = formRef.current!;
            f.classList.remove("shake");
            void f.offsetWidth;
            f.classList.add("shake");
            inputRef.current?.focus();
            return;
          }
          setBusy(true);
          setMsg({ text: "Consultando el registro del emisor…", err: false });
          router.push(`/v/${code}`);
        }}
      >
        <label className="sr" htmlFor={id}>
          Código del certificado
        </label>
        <input
          ref={inputRef}
          id={id}
          name="code"
          placeholder="AVL-XXXX-XXXX"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          inputMode="text"
          aria-describedby={`${id}-msg`}
          value={value}
          onChange={(e) => {
            setValue(normalizeCodeInput(e.target.value));
            if (msg.err) setMsg({ text: "El código tiene 8 letras y números. No importan los guiones.", err: false });
          }}
        />
        <button className="btn btn-primary" type="submit">
          {busy ? "Verificando…" : label}
        </button>
        <span className="bar" aria-hidden="true" />
      </form>
      <p className={msg.err ? "f-msg err" : "f-msg"} id={`${id}-msg`} aria-live="polite">
        {msg.text}
      </p>
    </>
  );
}

"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { requestDemoAction } from "@/features/for-orgs/actions";

type Field = "name" | "org" | "kind" | "cel" | "mail";

const fmtCel = (v: string) =>
  v
    .replace(/\D/g, "")
    .slice(0, 9)
    .replace(/^(\d{3})(\d{0,3})(\d{0,3}).*/, (_m, a, b, c) => [a, b, c].filter(Boolean).join(" "));

export function DemoForm() {
  const [v, setV] = useState({ name: "", org: "", kind: "", cel: "", mail: "", size: "De 1 a 3", website: "" });
  const [interests, setInterests] = useState<string[]>([]);
  const [bad, setBad] = useState<Set<Field>>(new Set());
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const againRef = useRef<HTMLButtonElement>(null);

  const rules: Record<Field, () => boolean> = {
    name: () => v.name.trim().length > 1,
    org: () => v.org.trim().length > 1,
    kind: () => !!v.kind,
    cel: () => /^9\d{8}$/.test(v.cel.replace(/\D/g, "")),
    mail: () => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.mail.trim()),
  };
  const recheck = (k: Field) => {
    if (!bad.has(k)) return;
    setBad((b) => {
      const n = new Set(b);
      if (rules[k]()) n.delete(k);
      return n;
    });
  };
  const cls = (k: Field, base = "f") => (bad.has(k) ? `${base} bad` : base);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setV((s) => ({ ...s, [k]: k === "cel" ? fmtCel(e.target.value) : e.target.value }));

  return (
    <div className={sent ? "form reveal in sent" : "form reveal in"} id="form">
      <form
        ref={formRef}
        className="f-wrap"
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          setError(null);
          const failed = (Object.keys(rules) as Field[]).filter((k) => !rules[k]());
          setBad(new Set(failed));
          if (failed.length) {
            formRef.current?.querySelector<HTMLInputElement>(`[data-f="${failed[0]}"] input`)?.focus();
            return;
          }
          setBusy(true);
          const r = await requestDemoAction({
            name: v.name,
            organization: v.org,
            kind: v.kind as "ins" | "cer" | "ist",
            phone: v.cel,
            email: v.mail,
            size: v.size as "De 1 a 3",
            interests: interests as ("pagos" | "aula" | "notas" | "cert")[],
            website: v.website,
          });
          setBusy(false);
          if (!r.ok) {
            setError(r.error);
            return;
          }
          setSent(v.name.trim().split(/\s+/)[0]);
          requestAnimationFrame(() => againRef.current?.focus({ preventScroll: true }));
        }}
      >
        <div className="f-grid">
          <div className={cls("name")} data-f="name">
            <label htmlFor="d-name">Tu nombre</label>
            <input className="inp" id="d-name" autoComplete="name" placeholder="Nombre y apellido" value={v.name} onChange={(e) => { set("name")(e); recheck("name"); }} />
            <span className="err">Escribe tu nombre.</span>
          </div>
          <div className={cls("org")} data-f="org">
            <label htmlFor="d-org">Organización</label>
            <input className="inp" id="d-org" autoComplete="organization" placeholder="Nombre de tu organización" value={v.org} onChange={(e) => { set("org")(e); recheck("org"); }} />
            <span className="err">Escribe el nombre de tu organización.</span>
          </div>
          <fieldset className={cls("kind", "f full")} data-f="kind">
            <legend>¿Qué describe mejor tu caso?</legend>
            <div className="pick">
              {[
                ["ins", "Instructor independiente"],
                ["cer", "Certificadora"],
                ["ist", "Instituto o academia"],
              ].map(([val, label]) => (
                <label key={val}>
                  <input type="radio" name="kind" value={val} checked={v.kind === val} onChange={() => { setV((s) => ({ ...s, kind: val })); setBad((b) => { const n = new Set(b); n.delete("kind"); return n; }); }} />
                  <span>{label}</span>
                </label>
              ))}
            </div>
            <span className="err">Elige una opción.</span>
          </fieldset>
          <div className={cls("cel")} data-f="cel">
            <label htmlFor="d-cel">Celular (WhatsApp)</label>
            <input className="inp num" id="d-cel" inputMode="numeric" autoComplete="tel-national" placeholder="9XX XXX XXX" value={v.cel} onChange={(e) => { set("cel")(e); recheck("cel"); }} />
            <span className="err">Son 9 dígitos y empieza con 9.</span>
          </div>
          <div className={cls("mail")} data-f="mail">
            <label htmlFor="d-mail">Correo</label>
            <input className="inp" id="d-mail" type="email" autoComplete="email" placeholder="tu@correo.com" value={v.mail} onChange={(e) => { set("mail")(e); recheck("mail"); }} />
            <span className="err">Revisa tu correo.</span>
          </div>
          <div className="f full">
            <label htmlFor="d-size">¿Cuántos cursos dictas?</label>
            <select className="inp" id="d-size" value={v.size} onChange={set("size")}>
              <option>De 1 a 3</option>
              <option>De 4 a 10</option>
              <option>Más de 10</option>
            </select>
          </div>
          <fieldset className="f full">
            <legend>
              ¿Qué quieres ordenar primero? <span className="hint">Opcional</span>
            </legend>
            <div className="pick">
              {[
                ["pagos", "Pagos"],
                ["aula", "Aula"],
                ["notas", "Notas"],
                ["cert", "Certificados"],
              ].map(([val, label]) => (
                <label key={val}>
                  <input
                    type="checkbox"
                    value={val}
                    checked={interests.includes(val)}
                    onChange={(e) => setInterests((s) => (e.target.checked ? [...s, val] : s.filter((x) => x !== val)))}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={v.website} onChange={set("website")} style={{ position: "absolute", left: "-9999px", width: 1, height: 1 }} />
        </div>
        <div className="f-foot">
          <small>
            {error ?? (
              <>
                Te escribimos por WhatsApp para coordinar el horario. Usamos tus datos solo para esta demo (
                <Link href="/privacidad">privacidad</Link>).
              </>
            )}
          </small>
          <button className="btn btn-primary" type="submit" id="d-btn" disabled={busy}>
            {busy ? (
              <>
                <span className="spin" aria-hidden="true" />
                Enviando
              </>
            ) : (
              "Pedir una demo"
            )}
          </button>
        </div>
      </form>
      <div className="ok-box" role="status" aria-live="polite">
        <div className="chk" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path d="m5 12 5 5 9-10" />
          </svg>
        </div>
        <h3 id="d-ok">{sent ? `Listo, ${sent}.` : "Listo."}</h3>
        <p>Te escribimos por WhatsApp para coordinar la demo. Ten a la mano los enlaces de uno de tus cursos.</p>
        <button
          ref={againRef}
          className="btn btn-ghost"
          type="button"
          onClick={() => {
            setSent(null);
            document.getElementById("d-name")?.focus();
          }}
        >
          Volver al formulario
        </button>
      </div>
    </div>
  );
}

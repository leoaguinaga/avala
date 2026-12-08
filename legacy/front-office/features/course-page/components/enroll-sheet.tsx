"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Sheet } from "@/components/avala/site/sheet";
import { lookupDniAction } from "@/features/enrollment/identity-actions";
import { requestEnrollmentV2Action, submitPaymentReceiptAction } from "@/features/enrollment/actions";
import type { PaymentMethodType } from "@/features/enrollment/types";
import type { CoursePageData } from "@/features/course-page/types";
import { formatPrice, GroupText, useCourseEnroll } from "./course-enroll-context";

type Step = 1 | 2 | 3 | 4 | "already";
type Look = "idle" | "loading" | "found" | "not_found" | "unavailable" | "limited";

const MAX_BYTES = 2 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

const NOTE: Partial<Record<Look, string>> = {
  not_found: "No encontramos ese DNI en RENIEC. Revisa el número o escribe tu nombre tal como figura en tu documento.",
  unavailable: "No pudimos consultar RENIEC en este momento. Escribe tu nombre tal como figura en tu DNI.",
  limited: "Hiciste muchas consultas seguidas. Escribe tu nombre tal como figura en tu DNI.",
};

const holdFmt = new Intl.DateTimeFormat("es-PE", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "America/Lima",
});

export function EnrollSheet({
  course,
  org,
  orgShortName,
  identitySimulated,
}: {
  course: Pick<CoursePageData["course"], "id" | "title">;
  org: Pick<CoursePageData["org"], "name" | "payment">;
  orgShortName: string;
  identitySimulated: boolean;
}) {
  const { sheet, selected, price } = useCourseEnroll();
  const free = price === null || price <= 0;
  const reduce = useRef(false);

  const [step, setStep] = useState<Step>(1);
  const [dir, setDir] = useState<0 | 1 | -1>(0);
  const [docCE, setDocCE] = useState(false);
  const [dni, setDni] = useState("");
  const [look, setLook] = useState<Look>("idle");
  const [nom, setNom] = useState("");
  const [ape, setApe] = useState("");
  const [cel, setCel] = useState("");
  const [mail, setMail] = useState("");
  const [okData, setOkData] = useState(false);
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [mark, setMark] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [holdUntil, setHoldUntil] = useState<string | null>(null);

  const methods = (
    [
      org.payment.yape && { id: "YAPE" as const, label: "Yape" },
      org.payment.plin && { id: "PLIN" as const, label: "Plin" },
      org.payment.bank && { id: "TRANSFER" as const, label: "Transferencia" },
    ] as const
  ).filter(Boolean) as { id: PaymentMethodType; label: string }[];
  const [method, setMethod] = useState<PaymentMethodType>(methods[0]?.id ?? "YAPE");
  const [copied, setCopied] = useState<string | null>(null);

  const [op, setOp] = useState("");
  const [opBad, setOpBad] = useState(false);
  const [file, setFile] = useState<{ name: string; url: string | null } | null>(null);
  const [over, setOver] = useState(false);

  const seq = useRef(0);
  const bodyRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);
  const dniRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    reduce.current = matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  /* ---------- Paso 1: validación ---------- */
  const celDigits = cel.replace(/\s/g, "");
  const manual = docCE || look === "not_found" || look === "unavailable" || look === "limited";
  const valid = {
    dni: docCE ? /^\d{9,12}$/.test(dni) : /^\d{8}$/.test(dni) && look !== "loading",
    nom: !manual || nom.trim().length > 1,
    ape: !manual || ape.trim().length > 1,
    cel: /^9\d{8}$/.test(celDigits),
    mail: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail.trim()),
  };
  const ok1 = Object.values(valid).every(Boolean) && okData;
  const bad = (k: keyof typeof valid, v: string) => !valid[k] && (mark || (touched.has(k) && v !== ""));
  const touch = (k: string) => setTouched((t) => (t.has(k) ? t : new Set(t).add(k)));

  const runLook = useCallback(async (v: string) => {
    const my = ++seq.current;
    setLook("loading");
    setNom("");
    setApe("");
    const r = await lookupDniAction(v);
    if (my !== seq.current) return;
    if (r.status === "found") {
      setNom(r.firstName);
      setApe(r.lastNames);
      setLook("found");
    } else {
      setLook(r.status === "invalid" ? "not_found" : r.status);
    }
  }, []);

  const resetLook = () => {
    seq.current++;
    setLook("idle");
    setNom("");
    setApe("");
  };

  const onDni = (raw: string) => {
    const v = raw.replace(/\D/g, "").slice(0, docCE ? 12 : 8);
    setDni(v);
    if (docCE) return;
    if (v.length === 8 && v !== dni) void runLook(v);
    else if (v.length < 8 && look !== "idle") resetLook();
  };

  const switchDoc = () => {
    setDocCE((c) => !c);
    setDni("");
    resetLook();
    setTouched((t) => {
      const n = new Set(t);
      n.delete("dni");
      return n;
    });
    requestAnimationFrame(() => dniRef.current?.focus());
  };

  /* ---------- Pasos ---------- */
  const go = (n: Step, d: 1 | -1) => {
    setDir(d);
    setStep(n);
    setError(null);
    bodyRef.current?.scrollTo({ top: 0 });
  };

  useEffect(() => {
    if (!dir) return;
    const t = setTimeout(
      () => {
        const el =
          step === 4 || step === "already"
            ? bodyRef.current?.querySelector<HTMLElement>(".done h3")
            : bodyRef.current?.querySelector<HTMLElement>(`[data-step="${step}"] input:not([type=hidden])`);
        el?.focus({ preventScroll: true });
      },
      reduce.current ? 0 : 80
    );
    return () => clearTimeout(t);
  }, [step, dir]);

  /* Pestañas de pago: el fondo se desliza hasta la elegida. */
  const placeTab = useCallback(() => {
    const t = tabsRef.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    const th = thumbRef.current;
    if (!t || !th) return;
    th.style.width = `${t.offsetWidth}px`;
    th.style.left = "4px";
    th.style.transform = `translateX(${t.offsetLeft - 4}px)`;
  }, []);
  useLayoutEffect(() => {
    if (step === 2) placeTab();
  }, [step, method, placeTab]);
  useEffect(() => {
    addEventListener("resize", placeTab);
    return () => removeEventListener("resize", placeTab);
  }, [placeTab]);

  const submit1 = async () => {
    if (!ok1) {
      setMark(true);
      requestAnimationFrame(() => {
        const el =
          [...(bodyRef.current?.querySelectorAll<HTMLInputElement>(".f.bad input") ?? [])].find((i) => i.offsetParent) ??
          bodyRef.current?.querySelector<HTMLInputElement>("#ok-data");
        el?.focus();
      });
      return;
    }
    setBusy(true);
    setError(null);
    const res = await requestEnrollmentV2Action({
      courseId: course.id,
      fullName: `${nom.trim()} ${ape.trim()}`.trim(),
      documentNumber: dni,
      documentType: docCE ? "CE" : "DNI",
      email: mail.trim(),
      phone: celDigits,
      acceptedTerms: okData,
      groupId: selected?.id ?? null,
    });
    setBusy(false);
    if (!res.success) {
      setError(res.error);
      return;
    }
    setToken(res.accessToken);
    setHoldUntil(holdFmt.format(new Date(res.reservedUntilIso)).replace(/\./g, ""));
    if (res.status === "ACTIVE" || res.status === "COMPLETED") go("already", 1);
    else go(free ? 4 : 2, 1);
  };

  const upload = async (f: File) => {
    setOpBad(false);
    if (!TYPES.includes(f.type)) {
      setError("Sube una imagen JPG, PNG o WebP.");
      return;
    }
    if (f.size > MAX_BYTES) {
      setError("La imagen pesa más de 2 MB. Toma una captura más liviana.");
      return;
    }
    if (!token) return;
    setError(null);
    setFile({ name: f.name, url: null });
    try {
      const pre = await fetch(`/api/matriculas/${encodeURIComponent(token)}/comprobante`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mimeType: f.type, sizeBytes: f.size }),
      });
      const j = (await pre.json()) as { uploadUrl?: string; publicUrl?: string; error?: string };
      if (!pre.ok || !j.uploadUrl || !j.publicUrl) throw new Error(j.error || "No pudimos preparar la subida.");
      const put = await fetch(j.uploadUrl, { method: "PUT", headers: { "Content-Type": f.type }, body: f });
      if (!put.ok) throw new Error("No pudimos subir la captura. Intenta otra vez.");
      setFile({ name: f.name, url: j.publicUrl });
    } catch (e) {
      setFile(null);
      setError(e instanceof Error ? e.message : "No pudimos subir la captura.");
    }
  };

  const submit3 = async () => {
    if (!token) return;
    if (file && !file.url) return; // aún subiendo
    if (op.length < 6 && !file?.url) {
      setOpBad(true);
      bodyRef.current?.querySelector<HTMLInputElement>("#op")?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    const res = await submitPaymentReceiptAction({
      accessToken: token,
      method,
      operationCode: op || undefined,
      receiptUrl: file?.url || undefined,
    });
    setBusy(false);
    if (!res.success) {
      setError(res.error ?? "No pudimos enviar tu comprobante.");
      return;
    }
    go(4, 1);
  };

  const onNext = () => {
    if (busy) return;
    if (step === 1) void submit1();
    else if (step === 2) go(3, 1);
    else if (step === 3) void submit3();
  };

  const onOpen = () => {
    if (step === 4 || step === "already") {
      setStep(1);
      setDir(0);
      setDni("");
      setDocCE(false);
      resetLook();
      setNom("");
      setApe("");
      setCel("");
      setMail("");
      setOkData(false);
      setTouched(new Set());
      setMark(false);
      setOp("");
      setFile(null);
      setToken(null);
    }
    setError(null);
    setTimeout(
      () => bodyRef.current?.querySelector<HTMLInputElement>(`[data-step="${step === 4 || step === "already" ? 1 : step}"] input`)?.focus(),
      reduce.current ? 0 : 300
    );
  };

  const copy = (key: string, value: string) => {
    void navigator.clipboard?.writeText(value.replace(/\s/g, "")).catch(() => {});
    setCopied(key);
    setTimeout(() => setCopied((c) => (c === key ? null : c)), 1500);
  };

  const n = typeof step === "number" ? step : 4;
  const stepCls = (s: Step) => (step === s && dir ? (dir > 0 ? "in-f" : "in-b") : "");
  const labels = free ? ["Tus datos", "Listo", ""] : ["Tus datos", "Pago", "Comprobante"];
  const nextLabel = busy
    ? step === 3
      ? "Enviando…"
      : "Reservando tu cupo…"
    : step === 1
      ? free
        ? "Matricularme"
        : "Continuar al pago"
      : step === 2
        ? "Ya pagué"
        : "Enviar comprobante";
  const amount = formatPrice(price, true);
  const pay = org.payment;

  return (
    <Sheet ref={sheet} labelledBy="sh-title" onOpen={onOpen}>
      <div className="sh-top">
        <div className="ttl">
          <b id="sh-title">{course.title}</b>
          <small>
            <GroupText k="short" fallback={orgShortName} />
          </small>
        </div>
        <button className="x" type="button" aria-label="Cerrar" onClick={() => sheet.current?.close()}>
          <svg className="ico">
            <use href="#i-x" />
          </svg>
        </button>
      </div>
      <div className="prog" aria-hidden="true" style={free ? { gridTemplateColumns: "repeat(2,1fr)" } : undefined}>
        {(free ? [1, 2] : [1, 2, 3]).map((i) => (
          <i key={i} className={i <= Math.min(n, 3) || n === 4 ? "on" : undefined} />
        ))}
      </div>
      <div className="prog-l" aria-hidden="true" style={free ? { gridTemplateColumns: "repeat(2,1fr)" } : undefined}>
        {labels.filter(Boolean).map((l, i) => (
          <span key={l} className={i === Math.min(n, 3) - 1 && n < 4 ? "on" : undefined}>
            {l}
          </span>
        ))}
      </div>

      <div className="sh-body" ref={bodyRef}>
        {/* 1 · Datos */}
        <form
          className={`step ${stepCls(1)}`}
          data-step="1"
          hidden={step !== 1}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            onNext();
          }}
        >
          <h3>Tus datos</h3>
          <p className="hint">
            {docCE
              ? "Escribe tu nombre tal como figura en tu carné. Así aparecerá en tu certificado."
              : "Con tu DNI traemos tu nombre tal como figura en RENIEC. Así aparecerá en tu certificado."}
          </p>
          <div className="fields">
            <div className={`f full${bad("dni", dni) ? " bad" : ""}`}>
              <label htmlFor="dni">{docCE ? "Carné de extranjería" : "DNI"}</label>
              <div className="dni-box">
                <input
                  id="dni"
                  ref={dniRef}
                  className="mono"
                  inputMode="numeric"
                  maxLength={docCE ? 12 : 8}
                  autoComplete="off"
                  aria-describedby="dni-help"
                  required
                  value={dni}
                  onChange={(e) => onDni(e.target.value)}
                  onBlur={() => dni && touch("dni")}
                />
                <span className={`dni-st${look === "loading" || look === "found" ? " on" : ""}`} aria-hidden="true">
                  {look === "loading" && <span className="sp" />}
                  {look === "found" && (
                    <span className="ck">
                      <svg viewBox="0 0 24 24">
                        <path d="m5 12 5 5 9-10" />
                      </svg>
                    </span>
                  )}
                </span>
              </div>
              <span className="err">{docCE ? "Revisa el número de tu carné." : "El DNI tiene 8 números."}</span>
              <span className="help" id="dni-help">
                {docCE ? "Entre 9 y 12 números. " : "Escribe tus 8 números. "}
                <button className="lnk" type="button" onClick={switchDoc}>
                  {docCE ? "Usar DNI" : "No tengo DNI"}
                </button>
              </span>
            </div>

            {look === "found" && (
              <div className="who" aria-live="polite">
                <span className="who-k">Nombre en tu certificado</span>
                <b>{`${nom} ${ape}`}</b>
                <span className="who-src">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="m5 12 5 5 9-10" />
                  </svg>
                  Según RENIEC ·{" "}
                  <button
                    className="lnk"
                    type="button"
                    onClick={() => {
                      resetLook();
                      setDni("");
                      dniRef.current?.focus();
                    }}
                  >
                    No soy yo
                  </button>
                </span>
              </div>
            )}
            {NOTE[look] && !docCE && (
              <div className="note" role="status">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 8v5M12 16h.01" />
                </svg>
                <span>{NOTE[look]}</span>
              </div>
            )}

            {manual && (
              <>
                <div className={`f${bad("nom", nom) ? " bad" : ""}`}>
                  <label htmlFor="nom">Nombres</label>
                  <input id="nom" autoComplete="given-name" required value={nom} onChange={(e) => setNom(e.target.value)} onBlur={() => nom && touch("nom")} />
                  <span className="err">Escribe tus nombres.</span>
                </div>
                <div className={`f${bad("ape", ape) ? " bad" : ""}`}>
                  <label htmlFor="ape">Apellidos</label>
                  <input id="ape" autoComplete="family-name" required value={ape} onChange={(e) => setApe(e.target.value)} onBlur={() => ape && touch("ape")} />
                  <span className="err">Escribe tus apellidos.</span>
                </div>
              </>
            )}

            <div className={`f${bad("cel", cel) ? " bad" : ""}`}>
              <label htmlFor="cel">Celular (WhatsApp)</label>
              <input
                id="cel"
                className="mono"
                inputMode="tel"
                maxLength={11}
                autoComplete="tel-national"
                placeholder="9XX XXX XXX"
                required
                value={cel}
                onChange={(e) => {
                  const d = e.target.value.replace(/\D/g, "").slice(0, 9);
                  setCel(d.replace(/(\d{3})(\d{0,3})(\d{0,3})/, (_m, a, b, c) => [a, b, c].filter(Boolean).join(" ")));
                }}
                onBlur={() => cel && touch("cel")}
              />
              <span className="err">9 números, empieza con 9.</span>
            </div>
            <div className={`f${bad("mail", mail) ? " bad" : ""}`}>
              <label htmlFor="mail">Correo</label>
              <input id="mail" type="email" autoComplete="email" required value={mail} onChange={(e) => setMail(e.target.value)} onBlur={() => mail && touch("mail")} />
              <span className="err">Revisa tu correo.</span>
            </div>
            {identitySimulated && !docCE && (
              <p className="demo-hint">
                Consulta a RENIEC simulada en este entorno · prueba <span className="mono">45874521</span> (responde),{" "}
                <span className="mono">11111111</span> (no responde) u otro número (no encontrado).
              </p>
            )}
          </div>
          <label className="check">
            <input type="checkbox" id="ok-data" checked={okData} onChange={(e) => setOkData(e.target.checked)} />
            <span>
              Acepto que {org.name} y Avala usen mis datos para mi matrícula y mi certificado.{" "}
              <a href="/privacidad" target="_blank" rel="noopener">
                Política de privacidad
              </a>
            </span>
          </label>
          {mark && !okData && (
            <p className="srv-err" style={{ marginTop: 10 }}>
              Marca la casilla para continuar.
            </p>
          )}
          <div className="summary" aria-live="polite">
            {selected && (
              <>
                <div>
                  <span>Grupo</span>
                  <b>
                    <GroupText k="name" />
                  </b>
                </div>
                <div>
                  <span>Fechas</span>
                  <b>
                    <GroupText k="when" />
                  </b>
                </div>
              </>
            )}
            <div>
              <span>Total</span>
              <b className="mono num">{amount}</b>
            </div>
          </div>
          <button type="submit" hidden />
        </form>

        {/* 2 · Pago */}
        {!free && (
          <div className={`step ${stepCls(2)}`} data-step="2" hidden={step !== 2}>
            <h3>Paga y guarda tu comprobante</h3>
            {holdUntil && (
              <div className="hold">
                <svg className="ico">
                  <use href="#i-clock" />
                </svg>
                <span>
                  Tu cupo está reservado hasta el <b>{holdUntil}</b>.
                </span>
              </div>
            )}
            <div className="amount">
              <span>Monto exacto</span>
              <b className="num">{amount}</b>
            </div>
            {methods.length > 0 ? (
              <>
                {methods.length > 1 && (
                  <div className="tabs" role="tablist" aria-label="Medio de pago" ref={tabsRef}>
                    <span className="thumb" aria-hidden="true" ref={thumbRef} />
                    {methods.map((m, i) => (
                      <button
                        key={m.id}
                        type="button"
                        role="tab"
                        id={`tb-${m.id}`}
                        aria-selected={method === m.id}
                        aria-controls={`pp-${m.id}`}
                        tabIndex={method === m.id ? 0 : -1}
                        onClick={() => setMethod(m.id)}
                        onKeyDown={(e) => {
                          const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                          if (!d) return;
                          e.preventDefault();
                          const nx = methods[(i + d + methods.length) % methods.length]!;
                          setMethod(nx.id);
                          requestAnimationFrame(() => document.getElementById(`tb-${nx.id}`)?.focus());
                        }}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                )}
                {pay.yape && (
                  <div className="pay-panel wide" id="pp-YAPE" role="tabpanel" aria-labelledby="tb-YAPE" hidden={method !== "YAPE"}>
                    <dl>
                      <div>
                        <dt>Yapea al número</dt>
                        <dd>
                          <span className="mono num">{pay.yape.number}</span>
                          <CopyBtn k="yape" v={pay.yape.number} copied={copied} onCopy={copy} />
                        </dd>
                      </div>
                      <div>
                        <dt>A nombre de</dt>
                        <dd>{pay.yape.holder}</dd>
                      </div>
                    </dl>
                  </div>
                )}
                {pay.plin && (
                  <div className="pay-panel wide" id="pp-PLIN" role="tabpanel" aria-labelledby="tb-PLIN" hidden={method !== "PLIN"}>
                    <dl>
                      <div>
                        <dt>Plinea al número</dt>
                        <dd>
                          <span className="mono num">{pay.plin.number}</span>
                          <CopyBtn k="plin" v={pay.plin.number} copied={copied} onCopy={copy} />
                        </dd>
                      </div>
                      <div>
                        <dt>A nombre de</dt>
                        <dd>{pay.plin.holder}</dd>
                      </div>
                    </dl>
                  </div>
                )}
                {pay.bank && (
                  <div className="pay-panel wide" id="pp-TRANSFER" role="tabpanel" aria-labelledby="tb-TRANSFER" hidden={method !== "TRANSFER"}>
                    <dl>
                      <div>
                        <dt>Banco</dt>
                        <dd>{pay.bank.name}</dd>
                      </div>
                      <div>
                        <dt>Número de cuenta</dt>
                        <dd>
                          <span className="mono num">{pay.bank.account}</span>
                          <CopyBtn k="acc" v={pay.bank.account} copied={copied} onCopy={copy} />
                        </dd>
                      </div>
                      {pay.bank.cci && (
                        <div>
                          <dt>CCI</dt>
                          <dd>
                            <span className="mono num">{pay.bank.cci}</span>
                            <CopyBtn k="cci" v={pay.bank.cci} copied={copied} onCopy={copy} />
                          </dd>
                        </div>
                      )}
                      <div>
                        <dt>Titular</dt>
                        <dd>{pay.bank.holder}</dd>
                      </div>
                    </dl>
                  </div>
                )}
              </>
            ) : (
              <p className="hint" style={{ marginTop: 18 }}>
                {orgShortName} te enviará los datos de pago por correo o WhatsApp. Cuando pagues, vuelve a esta matrícula desde el
                enlace que te llegó y envía tu comprobante.
              </p>
            )}
          </div>
        )}

        {/* 3 · Comprobante */}
        {!free && (
          <form
            className={`step ${stepCls(3)}`}
            data-step="3"
            hidden={step !== 3}
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              onNext();
            }}
          >
            <h3>Envía tu comprobante</h3>
            <p className="hint">Con el número de operación o una captura basta. {orgShortName} lo compara con su cuenta.</p>
            <div className="fields">
              <div className={`f full${opBad ? " bad" : ""}`}>
                <label htmlFor="op">Número de operación</label>
                <input
                  id="op"
                  className="mono"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="Ej. 01234567"
                  value={op}
                  onChange={(e) => {
                    setOp(e.target.value.replace(/\D/g, "").slice(0, 12));
                    setOpBad(false);
                  }}
                />
                <span className="err">Escribe el número de operación o sube una captura.</span>
              </div>
            </div>
            <div className="or">o</div>
            {file ? (
              <div className="file">
                <svg className="ico">
                  <use href={file.url ? "#i-check" : "#i-up"} />
                </svg>
                <span>{file.url ? file.name : `Subiendo ${file.name}…`}</span>
                <button type="button" onClick={() => setFile(null)}>
                  Quitar
                </button>
              </div>
            ) : (
              <label
                className={`drop${over ? " over" : ""}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOver(true);
                }}
                onDragEnter={(e) => {
                  e.preventDefault();
                  setOver(true);
                }}
                onDragLeave={() => setOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setOver(false);
                  const f = e.dataTransfer.files[0];
                  if (f) void upload(f);
                }}
              >
                <svg className="ico">
                  <use href="#i-up" />
                </svg>
                <b>Sube la captura del pago</b>
                <span>JPG, PNG o WebP · hasta 2 MB</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void upload(f);
                    e.target.value = "";
                  }}
                />
              </label>
            )}
            <button type="submit" hidden />
          </form>
        )}

        {/* 4 · Listo */}
        {step === 4 && (
          <div className="step done" data-step="4">
            <div className="seal" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path pathLength={40} d="m5 12.5 4.5 4.5L19 7.5" />
              </svg>
            </div>
            <h3 tabIndex={-1}>{free ? "Recibimos tu matrícula." : "Recibimos tu comprobante."}</h3>
            <p className="hint">
              {free
                ? `${orgShortName} confirma tu matrícula y te avisamos por correo apenas se habilite tu aula.`
                : `${orgShortName} lo revisa y confirma tu pago. Te avisamos por correo apenas se habilite tu aula.`}
            </p>
            <ol className="track">
              <li>
                <span className="d ok">
                  <svg className="ico">
                    <use href="#i-check" />
                  </svg>
                </span>
                <div>
                  <b>Cupo reservado</b>
                  <span>
                    <GroupText k="name" fallback={course.title} />
                  </span>
                </div>
              </li>
              {!free && (
                <li>
                  <span className="d ok">
                    <svg className="ico">
                      <use href="#i-check" />
                    </svg>
                  </span>
                  <div>
                    <b>Comprobante enviado</b>
                    <span>Hoy</span>
                  </div>
                </li>
              )}
              <li>
                <span className="d now">{free ? 2 : 3}</span>
                <div>
                  <b>{free ? "Confirmación de tu matrícula" : "Confirmación del pago"}</b>
                  <span>
                    {free ? `${orgShortName} revisa tu solicitud.` : "Si algo no cuadra, te pedimos otro comprobante sin perder tu cupo."}
                  </span>
                </div>
              </li>
              <li>
                <span className="d">{free ? 3 : 4}</span>
                <div>
                  <b>Acceso a tu aula</b>
                  <span>
                    {selected ? (
                      <>
                        Empiezas el{" "}
                        <b style={{ display: "inline", fontWeight: 500, color: "var(--ink)" }}>
                          <GroupText k="start" />
                        </b>
                      </>
                    ) : (
                      "Apenas se confirme, a tu ritmo."
                    )}
                  </span>
                </div>
              </li>
            </ol>
            {token && (
              <p className="hint" style={{ marginTop: 8 }}>
                <a href={`/m/${token}`}>Ver el estado de mi matrícula</a>
              </p>
            )}
          </div>
        )}

        {step === "already" && (
          <div className="step done" data-step="4">
            <div className="seal" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path pathLength={40} d="m5 12.5 4.5 4.5L19 7.5" />
              </svg>
            </div>
            <h3 tabIndex={-1}>Ya estás matriculado en este curso.</h3>
            <p className="hint">Entra a tu aula con el correo con el que te matriculaste.</p>
            <p style={{ marginTop: 24 }}>
              <a className="btn btn-primary" href="/ingresar">
                Ingresar al aula
              </a>
            </p>
          </div>
        )}

        {error && (
          <p className="srv-err" role="alert" style={{ margin: "0 24px 24px" }}>
            {error}
          </p>
        )}
      </div>

      {(step === 1 || step === 2 || step === 3) && (
        <div className="sh-foot">
          {step !== 1 && (
            <button className="btn btn-ghost" type="button" onClick={() => go(((step as number) - 1) as Step, -1)} disabled={busy}>
              Atrás
            </button>
          )}
          <button
            className="btn btn-primary"
            type="button"
            onClick={onNext}
            aria-disabled={(step === 1 && !ok1) || busy || (step === 3 && !!file && !file.url) || undefined}
          >
            {nextLabel}
          </button>
        </div>
      )}
    </Sheet>
  );
}

function CopyBtn({ k, v, copied, onCopy }: { k: string; v: string; copied: string | null; onCopy: (k: string, v: string) => void }) {
  return (
    <button className={`cp${copied === k ? " done" : ""}`} type="button" onClick={() => onCopy(k, v)}>
      {copied === k ? "Copiado" : "Copiar"}
    </button>
  );
}

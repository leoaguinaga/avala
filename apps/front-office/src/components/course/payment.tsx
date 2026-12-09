/**
 * Piezas de pago compartidas por la hoja de matrícula (página de curso) y el estado de
 * matrícula (/m/[token]): medios de pago de la organización y envío del comprobante.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { actions } from "astro:actions";
import { cx } from "class-variance-authority";
import type { CoursePageResponse } from "@avala/contracts";
import { COURSE_ICONS, iconStroke, type CourseIconName } from "../../lib/course-icons";
import { InlineBone } from "../skeleton/bones";

export type Method = "YAPE" | "PLIN" | "TRANSFER";
export type Payment = CoursePageResponse["org"]["payment"];

const MAX_BYTES = 2 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export const field =
  "h-[46px] w-full min-w-0 rounded-xl border border-line bg-white px-3.5 text-base text-ink transition-[border-color,box-shadow] duration-200 outline-none focus:border-link focus:shadow-[0_0_0_4px_rgba(0,102,204,.14)] group-data-bad/f:border-risk";
export const fieldLabel = "text-[13px] font-medium text-ink-2";
export const fieldErr = "hidden text-[13px] text-risk group-data-bad/f:block";
export const hint = "mt-2 mb-0 text-[15px] text-muted";

export function Ico({ name, className }: { name: CourseIconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={cx(iconStroke, className)}
      dangerouslySetInnerHTML={{ __html: COURSE_ICONS[name] }}
    />
  );
}

export function methodsOf(pay: Payment): { id: Method; label: string }[] {
  return (
    [
      pay.yape && { id: "YAPE", label: "Yape" },
      pay.plin && { id: "PLIN", label: "Plin" },
      pay.bank && { id: "TRANSFER", label: "Transferencia" },
    ] as const
  ).filter(Boolean) as { id: Method; label: string }[];
}

/** Pestañas Yape / Plin / Transferencia con los datos de la cuenta y botones para copiar. */
export function PayMethods({
  pay,
  method,
  onMethod,
  orgShortName,
  active = true,
}: {
  pay: Payment;
  method: Method;
  onMethod: (m: Method) => void;
  orgShortName: string;
  /** Recoloca el fondo de la pestaña cuando el panel se vuelve visible. */
  active?: boolean;
}) {
  const methods = methodsOf(pay);
  const [copied, setCopied] = useState<string | null>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);

  const placeTab = useCallback(() => {
    const t = tabsRef.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    const th = thumbRef.current;
    if (!t || !th) return;
    th.style.setProperty("--w", `${t.offsetWidth}px`);
    th.style.setProperty("--x", `${t.offsetLeft - 4}px`);
  }, []);
  useLayoutEffect(() => {
    if (active) placeTab();
  }, [active, method, placeTab]);
  useEffect(() => {
    addEventListener("resize", placeTab);
    return () => removeEventListener("resize", placeTab);
  }, [placeTab]);

  const copy = (key: string, value: string) => {
    void navigator.clipboard?.writeText(value.replace(/\s/g, "")).catch(() => {});
    setCopied(key);
    setTimeout(() => setCopied((c) => (c === key ? null : c)), 1500);
  };

  if (methods.length === 0)
    return (
      <p className={cx(hint, "mt-[18px]")}>
        {orgShortName} te enviará los datos de pago por correo o WhatsApp. Cuando pagues, vuelve a
        esta matrícula desde el enlace que te llegó y envía tu comprobante.
      </p>
    );

  return (
    <>
      {methods.length > 1 && (
        <div
          role="tablist"
          aria-label="Medio de pago"
          ref={tabsRef}
          className="bg-bg-2 relative mt-5 flex gap-1 rounded-full p-1"
        >
          <span
            aria-hidden="true"
            ref={thumbRef}
            className="w-(--w) translate-x-(--x) absolute bottom-1 left-1 top-1 rounded-full bg-white shadow-[0_1px_2px_rgba(16,24,40,.08),0_4px_12px_-4px_rgba(16,24,40,.12)] transition-[translate,width] duration-[420ms] ease-out"
          />
          {methods.map((m, i) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              id={`tb-${m.id}`}
              aria-selected={method === m.id}
              aria-controls={`pp-${m.id}`}
              tabIndex={method === m.id ? 0 : -1}
              onClick={() => onMethod(m.id)}
              onKeyDown={(e) => {
                const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                if (!d) return;
                e.preventDefault();
                const nx = methods[(i + d + methods.length) % methods.length]!;
                onMethod(nx.id);
                requestAnimationFrame(() => document.getElementById(`tb-${nx.id}`)?.focus());
              }}
              className="text-ink-2 aria-selected:text-ink relative z-[1] h-9 flex-1 cursor-pointer rounded-full border-0 bg-transparent text-sm font-medium transition-colors duration-[250ms]"
            >
              {m.label}
            </button>
          ))}
        </div>
      )}
      {pay.yape && (
        <PayPanel id="YAPE" hidden={method !== "YAPE"}>
          <Row k="Yapea al número">
            <span className="font-mono tabular-nums">{pay.yape.number}</span>
            <CopyBtn k="yape" v={pay.yape.number} copied={copied} onCopy={copy} />
          </Row>
          <Row k="A nombre de">{pay.yape.holder}</Row>
        </PayPanel>
      )}
      {pay.plin && (
        <PayPanel id="PLIN" hidden={method !== "PLIN"}>
          <Row k="Plinea al número">
            <span className="font-mono tabular-nums">{pay.plin.number}</span>
            <CopyBtn k="plin" v={pay.plin.number} copied={copied} onCopy={copy} />
          </Row>
          <Row k="A nombre de">{pay.plin.holder}</Row>
        </PayPanel>
      )}
      {pay.bank && (
        <PayPanel id="TRANSFER" hidden={method !== "TRANSFER"}>
          <Row k="Banco">{pay.bank.name}</Row>
          <Row k="Número de cuenta">
            <span className="font-mono tabular-nums">{pay.bank.account}</span>
            <CopyBtn k="acc" v={pay.bank.account} copied={copied} onCopy={copy} />
          </Row>
          {pay.bank.cci && (
            <Row k="CCI">
              <span className="font-mono tabular-nums">{pay.bank.cci}</span>
              <CopyBtn k="cci" v={pay.bank.cci} copied={copied} onCopy={copy} />
            </Row>
          )}
          <Row k="Titular">{pay.bank.holder}</Row>
        </PayPanel>
      )}
    </>
  );
}

/**
 * Medios de pago en hueso (skeleton de /m/[token]): tres pestañas y el panel de la primera con
 * número y titular, mismo árbol que PayMethods.
 */
export function PayMethodsSkeleton() {
  return (
    <>
      <div aria-hidden="true" className="bg-bg-2 relative mt-5 flex gap-1 rounded-full p-1">
        {["2.6em", "2.4em", "6.6em"].map((w, i) => (
          <span
            key={w}
            className={cx(
              "relative z-[1] grid h-9 flex-1 place-items-center rounded-full text-sm font-medium",
              i === 0 &&
                "bg-white shadow-[0_1px_2px_rgba(16,24,40,.08),0_4px_12px_-4px_rgba(16,24,40,.12)]",
            )}
          >
            <InlineBone w={w} />
          </span>
        ))}
      </div>
      <div className="border-line-2 mt-4 grid items-center gap-[18px] rounded-[18px] border p-5">
        <dl className="m-0 grid gap-2 text-sm">
          <div>
            <dt className="text-xs">
              <InlineBone w="8em" />
            </dt>
            <dd className="m-0 flex flex-wrap items-center gap-2 font-medium">
              <span>
                <InlineBone w="7.5em" />
              </span>
              <span className="border-line h-[26px] rounded-full border bg-white px-2.5 text-xs font-medium leading-[24px]">
                Copiar
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-xs">
              <InlineBone w="6em" />
            </dt>
            <dd className="m-0 flex flex-wrap items-center gap-2 font-medium">
              <span>
                <InlineBone w="11em" />
              </span>
            </dd>
          </div>
        </dl>
      </div>
    </>
  );
}

/** Estado del comprobante: número de operación o captura subida con URL firmada. */
export function useReceipt(token: string | null, setError: (m: string | null) => void) {
  const [op, setOpRaw] = useState("");
  const [opBad, setOpBad] = useState(false);
  const [file, setFile] = useState<{ name: string; url: string | null } | null>(null);
  const [over, setOver] = useState(false);

  const setOp = (v: string) => {
    setOpRaw(v.replace(/\D/g, "").slice(0, 12));
    setOpBad(false);
  };

  const upload = async (f: File) => {
    setOpBad(false);
    const mimeType = TYPES.find((t) => t === f.type);
    if (!mimeType) return setError("Sube una imagen JPG, PNG o WebP.");
    if (f.size > MAX_BYTES)
      return setError("La imagen pesa más de 2 MB. Toma una captura más liviana.");
    if (!token) return;
    setError(null);
    setFile({ name: f.name, url: null });
    try {
      const { data, error: err } = await actions.receiptUpload({
        token,
        mimeType,
        sizeBytes: f.size,
      });
      if (err || !data) throw new Error(err?.message ?? "No pudimos preparar la subida.");
      const put = await fetch(data.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": f.type },
        body: f,
      });
      if (!put.ok) throw new Error("No pudimos subir la captura. Intenta otra vez.");
      setFile({ name: f.name, url: data.publicUrl });
    } catch (e) {
      setFile(null);
      setError(e instanceof Error ? e.message : "No pudimos subir la captura.");
    }
  };

  /** Envía el comprobante. Devuelve true si el servidor lo aceptó. */
  const submit = async (method: Method, focus: () => void): Promise<boolean> => {
    if (!token) return false;
    if (file && !file.url) return false; // aún subiendo
    if (op.length < 6 && !file?.url) {
      setOpBad(true);
      focus();
      return false;
    }
    setError(null);
    const { error: err } = await actions.submitReceipt({
      token,
      method,
      operationCode: op || undefined,
      receiptUrl: file?.url || undefined,
    });
    if (err) {
      setError(err.message || "No pudimos enviar tu comprobante.");
      return false;
    }
    return true;
  };

  const reset = () => {
    setOpRaw("");
    setOpBad(false);
    setFile(null);
  };

  return { op, setOp, opBad, file, setFile, over, setOver, upload, submit, reset };
}

export type Receipt = ReturnType<typeof useReceipt>;

/** Número de operación, separador «o» y zona para soltar la captura. */
export function ReceiptFields({ r, opId = "op" }: { r: Receipt; opId?: string }) {
  return (
    <>
      <div className="mt-6 grid">
        <div data-bad={r.opBad || undefined} className="group/f grid min-w-0 gap-1.5">
          <label className={fieldLabel} htmlFor={opId}>
            Número de operación
          </label>
          <input
            id={opId}
            className={cx(field, "font-mono tracking-[.04em]")}
            inputMode="numeric"
            autoComplete="off"
            placeholder="Ej. 01234567"
            value={r.op}
            onChange={(e) => r.setOp(e.target.value)}
          />
          <span className={fieldErr}>Escribe el número de operación o sube una captura.</span>
        </div>
      </div>
      <div className="text-muted before:bg-line-2 after:bg-line-2 mt-[18px] flex items-center gap-3 text-[13px] before:h-px before:flex-1 before:content-[''] after:h-px after:flex-1 after:content-['']">
        o
      </div>
      {r.file ? (
        <div className="animate-up bg-ok-bg text-ok mt-3.5 flex items-center gap-2.5 rounded-[14px] px-3.5 py-3 text-sm">
          <Ico name={r.file.url ? "check" : "up"} className="size-[18px] flex-none" />
          <span className="text-ink min-w-0 flex-1 truncate">
            {r.file.url ? r.file.name : `Subiendo ${r.file.name}…`}
          </span>
          <button
            type="button"
            onClick={() => r.setFile(null)}
            className="text-muted cursor-pointer border-0 bg-transparent text-[13px] font-medium"
          >
            Quitar
          </button>
        </div>
      ) : (
        <label
          data-over={r.over || undefined}
          onDragOver={(e) => {
            e.preventDefault();
            r.setOver(true);
          }}
          onDragEnter={(e) => {
            e.preventDefault();
            r.setOver(true);
          }}
          onDragLeave={() => r.setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            r.setOver(false);
            const f = e.dataTransfer.files[0];
            if (f) void r.upload(f);
          }}
          className="border-line text-muted hover:border-ink hover:bg-bg-2 data-over:border-ink data-over:bg-bg-2 relative mt-3.5 grid cursor-pointer place-items-center gap-1.5 rounded-2xl border-[1.5px] border-dashed px-4 py-[26px] text-center text-sm transition-colors duration-200"
        >
          <Ico name="up" className="text-ink size-6" />
          <b className="text-ink font-medium">Sube la captura del pago</b>
          <span>JPG, PNG o WebP · hasta 2 MB</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="absolute size-px opacity-0"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void r.upload(f);
              e.target.value = "";
            }}
          />
        </label>
      )}
    </>
  );
}

function PayPanel({ id, hidden, children }: { id: Method; hidden: boolean; children: ReactNode }) {
  return (
    <div
      id={`pp-${id}`}
      role="tabpanel"
      aria-labelledby={`tb-${id}`}
      hidden={hidden}
      className="animate-fade border-line-2 mt-4 grid items-center gap-[18px] rounded-[18px] border p-5"
    >
      <dl className="m-0 grid gap-2 text-sm">{children}</dl>
    </div>
  );
}

function Row({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-muted text-xs">{k}</dt>
      <dd className="m-0 flex flex-wrap items-center gap-2 font-medium">{children}</dd>
    </div>
  );
}

function CopyBtn({
  k,
  v,
  copied,
  onCopy,
}: {
  k: string;
  v: string;
  copied: string | null;
  onCopy: (k: string, v: string) => void;
}) {
  const done = copied === k;
  return (
    <button
      type="button"
      onClick={() => onCopy(k, v)}
      className={cx(
        "h-[26px] cursor-pointer rounded-full border bg-white px-2.5 text-xs font-medium",
        done ? "text-ok border-[#cfe8d5]" : "border-line text-ink",
      )}
    >
      {done ? "Copiado" : "Copiar"}
    </button>
  );
}

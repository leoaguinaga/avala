/**
 * Pago y comprobante en /m/[token]: muestra los medios de pago de la organización y envía
 * el comprobante por Astro Actions. Al aceptarse, recarga para mostrar el nuevo estado.
 */
import { useState } from "react";
import { cx } from "class-variance-authority";
import { button } from "../../lib/ui";
import {
  methodsOf,
  PayMethods,
  PayMethodsSkeleton,
  ReceiptFields,
  useReceipt,
  type Method,
  type Payment,
} from "./payment";

export default function ReceiptForm({
  token,
  pay,
  orgShortName,
}: {
  token: string;
  pay: Payment;
  orgShortName: string;
}) {
  const methods = methodsOf(pay);
  const [method, setMethod] = useState<Method>(methods[0]?.id ?? "TRANSFER");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const rc = useReceipt(token, setError);
  const uploading = !!rc.file && !rc.file.url;

  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy || uploading) return;
        setBusy(true);
        const ok = await rc.submit(method, () =>
          document.querySelector<HTMLInputElement>("#m-op")?.focus(),
        );
        if (ok) location.reload();
        else setBusy(false);
      }}
    >
      <PayMethods pay={pay} method={method} onMethod={setMethod} orgShortName={orgShortName} />
      <ReceiptFields r={rc} opId="m-op" />
      {error && (
        <p role="alert" className="animate-fade text-risk mb-0 mt-3.5 text-sm leading-normal">
          {error}
        </p>
      )}
      <button
        type="submit"
        aria-disabled={busy || uploading || undefined}
        className={cx(button({ size: "lg" }), "mt-6 w-full aria-disabled:opacity-40")}
      >
        {busy ? "Enviando…" : "Enviar comprobante"}
      </button>
    </form>
  );
}

/** Skeleton 1:1 del formulario (fallback de la server island de /m/[token]). */
export function ReceiptFormSkeleton() {
  const rc = useReceipt(null, () => {});
  return (
    <div inert>
      <PayMethodsSkeleton />
      <ReceiptFields r={rc} opId="m-op-skeleton" />
      <button type="button" className={cx(button({ size: "lg" }), "mt-6 w-full")}>
        Enviar comprobante
      </button>
    </div>
  );
}

"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FileCheck2,
  Loader2,
  MessageCircle,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type {
  EnrollmentCheckoutDto,
  PaymentMethodType,
} from "@/features/enrollment/types";
import { submitPaymentReceiptAction } from "@/features/enrollment/actions";
import { OrgMark } from "@/components/avala/org-mark";
import { StatusBadge } from "@/components/avala/status-badge";
import {
  GroupCard,
  GroupHeader,
  GroupList,
  GroupRow,
} from "@/components/avala/group-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface EnrollmentStatusClientProps {
  checkout: EnrollmentCheckoutDto;
  qrSvgData?: { size: number; path: string } | null;
}

const METHOD_LABELS: Record<PaymentMethodType, string> = {
  YAPE: "Yape",
  PLIN: "Plin",
  TRANSFER: "Transferencia",
};

const MAX_RECEIPT_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function formatPricePen(amount: number | null): string {
  if (amount === null || amount <= 0) return "Gratuito";
  return `S/ ${amount.toFixed(2)}`;
}

function formatDateTimePe(iso: string | null): string {
  if (!iso) return "Reciente";
  try {
    return new Intl.DateTimeFormat("es-PE", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function EnrollmentStatusClient({
  checkout,
  qrSvgData,
}: EnrollmentStatusClientProps) {
  const router = useRouter();
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const [selectedMethod, setSelectedMethod] = React.useState<PaymentMethodType>(
    checkout.payment.method ?? "YAPE"
  );
  const [operationCode, setOperationCode] = React.useState(
    checkout.stage === "OBSERVED" ? "" : (checkout.payment.operationCode ?? "")
  );
  const [receiptUrl, setReceiptUrl] = React.useState<string | null>(
    checkout.stage === "OBSERVED" ? null : checkout.payment.receiptUrl
  );
  const [uploadedFileName, setUploadedFileName] = React.useState<string | null>(
    null
  );
  const [isUploading, setIsUploading] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isResubmitting, setIsResubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const [receiptModalOpen, setReceiptModalOpen] = React.useState(false);

  const { organization: org, course, student, payment } = checkout;
  const priceDisplay = formatPricePen(course.pricePen);

  const handleCopy = async (key: string, label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast.success(`${label} copiado`);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 1800);
    } catch {
      toast.error("No se pudo copiar al portapapeles.");
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      toast.error("Usa una imagen JPG, PNG o WEBP.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_RECEIPT_BYTES) {
      toast.error("La captura excede el máximo de 2 MB.");
      event.target.value = "";
      return;
    }

    setErrorMessage(null);
    setIsUploading(true);

    try {
      const presignedRes = await fetch(
        `/api/matriculas/${encodeURIComponent(checkout.accessToken)}/comprobante`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mimeType: file.type,
            sizeBytes: file.size,
          }),
        }
      );

      const presignedJson = (await presignedRes.json()) as {
        uploadUrl?: string;
        publicUrl?: string;
        error?: string;
      };

      if (!presignedRes.ok || !presignedJson.uploadUrl || !presignedJson.publicUrl) {
        throw new Error(
          presignedJson.error || "No se pudo preparar la subida de la captura."
        );
      }

      const putRes = await fetch(presignedJson.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });

      if (!putRes.ok) {
        throw new Error("No se pudo subir el archivo. Intenta nuevamente.");
      }

      setReceiptUrl(presignedJson.publicUrl);
      setUploadedFileName(file.name);
      toast.success("Captura adjuntada");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Error al subir el comprobante.";
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmitReceipt = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    const cleanOp = operationCode.trim();
    if (!cleanOp && !receiptUrl) {
      const msg = "Sube la captura del pago o ingresa el número de operación.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await submitPaymentReceiptAction({
        accessToken: checkout.accessToken,
        method: selectedMethod,
        operationCode: cleanOp || undefined,
        receiptUrl: receiptUrl || undefined,
      });

      if (!res.success) {
        const msg = res.error || "No pudimos enviar tu comprobante.";
        setErrorMessage(msg);
        toast.error(msg);
        return;
      }

      setIsResubmitting(false);
      toast.success("Recibimos tu comprobante.");
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  };

  const showPaymentForm =
    checkout.stage === "PAYMENT_PENDING" ||
    (checkout.stage === "OBSERVED" && isResubmitting);

  const activePhone =
    selectedMethod === "YAPE"
      ? org.yapeNumber || "999 888 777"
      : org.plinNumber || org.yapeNumber || "999 888 777";

  const activeMethodLabel = METHOD_LABELS[selectedMethod];

  const submittedMethodText = (() => {
    const label = payment.method ? METHOD_LABELS[payment.method] : "Pago";
    return payment.operationCode
      ? `${label} · op. ${payment.operationCode}`
      : label;
  })();

  const isExternalReceipt = Boolean(
    payment.receiptUrl &&
      (payment.receiptUrl.startsWith("https://") ||
        payment.receiptUrl.startsWith("http://"))
  );

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Barra superior compacta */}
      <header className="sticky top-0 z-20 h-14 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-full max-w-[720px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href={`/o/${org.slug}/cursos/${course.slug}`}
              aria-label="Volver al curso"
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
            </Link>
            <div className="inline-flex h-8 min-w-0 items-center gap-2 rounded-full border border-border bg-popover pl-2 pr-3">
              <OrgMark
                name={org.name}
                accentColor={org.accentColor}
                initials={org.initials}
                logoUrl={org.logoUrl}
                size="xs"
              />
              <span className="truncate text-[13px] font-medium text-foreground">
                {org.name}
              </span>
            </div>
          </div>

          <span className="hidden sm:inline-block truncate max-w-[260px] text-[12px] text-muted-foreground">
            {course.title}
          </span>
        </div>
      </header>

      {/* R3 · Instrucciones de pago y envío/corrección de comprobante */}
      {showPaymentForm && (
        <>
          <main className="flex-1 px-4 py-7 sm:px-6 sm:py-10 pb-36">
            <form
              id="payment-receipt-form"
              onSubmit={handleSubmitReceipt}
              className="mx-auto flex w-full max-w-[460px] flex-col gap-6"
              noValidate
            >
              {checkout.stage === "OBSERVED" && isResubmitting && (
                <div className="flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={() => setIsResubmitting(false)}
                    className="inline-flex w-fit items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground"
                  >
                    <ArrowLeft className="size-3.5" aria-hidden="true" />
                    <span>Volver al motivo de observación</span>
                  </button>
                  {payment.observedReason && (
                    <div className="rounded-[var(--radius-md)] border border-danger/25 bg-danger-subtle px-4 py-3 text-[13px] leading-[1.45] text-danger-foreground">
                      Motivo: «{payment.observedReason}» — {org.name}
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <h1 className="type-h1 text-foreground">
                  {checkout.stage === "OBSERVED"
                    ? "Corrige tu comprobante"
                    : `Paga ${priceDisplay}`}
                </h1>
                <p className="text-[14px] leading-[1.45] text-muted-foreground">
                  {checkout.stage === "OBSERVED"
                    ? "Vuelve a enviar tu captura o número de operación; tu matrícula sigue reservada."
                    : "Tu matrícula queda reservada 48 h mientras pagas."}
                </p>
              </div>

              {/* Pestañas segmentadas: Yape | Plin | Transferencia */}
              <div
                role="tablist"
                aria-label="Método de pago"
                className="grid grid-cols-3 gap-1 rounded-[var(--radius-md)] border border-border bg-muted p-1"
              >
                {(["YAPE", "PLIN", "TRANSFER"] as PaymentMethodType[]).map(
                  (method) => {
                    const active = selectedMethod === method;
                    return (
                      <button
                        key={method}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSelectedMethod(method)}
                        className={cn(
                          "h-9 rounded-[calc(var(--radius-md)-4px)] px-3 text-[13px] font-medium transition-colors",
                          active
                            ? "bg-popover text-foreground shadow-xs"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {METHOD_LABELS[method]}
                      </button>
                    );
                  }
                )}
              </div>

              {/* Grupo 1: Datos de abono de la organización */}
              <GroupCard>
                <GroupHeader>
                  <span className="text-[14px] font-medium text-foreground">
                    {activeMethodLabel} a {org.name}
                  </span>
                  <span className="font-mono text-[12px] text-muted-foreground">
                    {priceDisplay}
                  </span>
                </GroupHeader>

                <GroupList>
                  {selectedMethod === "YAPE" || selectedMethod === "PLIN" ? (
                    <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4">
                      {qrSvgData && (
                        <div className="flex size-[120px] shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-border bg-background p-2.5">
                          <svg
                            viewBox={`0 0 ${qrSvgData.size} ${qrSvgData.size}`}
                            className="size-full text-foreground"
                            role="img"
                            aria-label={`Código QR para ${activeMethodLabel}`}
                          >
                            <path d={qrSvgData.path} fill="currentColor" />
                          </svg>
                        </div>
                      )}

                      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                        <span className="text-[12px] text-muted-foreground">
                          Escanea con {activeMethodLabel} o paga al número
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[20px] font-semibold tracking-tight text-foreground">
                            {activePhone}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy("phone", "Número", activePhone)
                            }
                            aria-label="Copiar número"
                            className="inline-flex size-7 items-center justify-center rounded-[var(--radius-sm)] border border-border bg-background text-muted-foreground transition-colors hover:text-foreground"
                          >
                            {copiedKey === "phone" ? (
                              <Check className="size-3.5 text-success" aria-hidden="true" />
                            ) : (
                              <Copy className="size-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                        <span className="text-[12.5px] text-muted-foreground">
                          Titular: {org.yapeHolder || org.name}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <>
                      <GroupRow>
                        <span className="text-[13px] text-muted-foreground">
                          Banco
                        </span>
                        <span className="text-[13.5px] font-medium text-foreground">
                          {org.bankName || "BCP"}
                        </span>
                      </GroupRow>
                      <GroupRow>
                        <span className="text-[13px] text-muted-foreground">
                          N.° de cuenta
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[13.5px] font-medium text-foreground">
                            {org.bankAccount || "193-98402194-0-12"}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(
                                "account",
                                "Cuenta",
                                org.bankAccount || "193-98402194-0-12"
                              )
                            }
                            aria-label="Copiar cuenta"
                            className="inline-flex size-7 items-center justify-center rounded-[var(--radius-sm)] border border-border bg-background text-muted-foreground hover:text-foreground"
                          >
                            {copiedKey === "account" ? (
                              <Check className="size-3.5 text-success" aria-hidden="true" />
                            ) : (
                              <Copy className="size-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </GroupRow>
                      <GroupRow>
                        <span className="text-[13px] text-muted-foreground">
                          CCI interbancario
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[13px] font-medium text-foreground">
                            {org.bankCci || "002-193-0098402194012-14"}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(
                                "cci",
                                "CCI",
                                org.bankCci || "002-193-0098402194012-14"
                              )
                            }
                            aria-label="Copiar CCI"
                            className="inline-flex size-7 items-center justify-center rounded-[var(--radius-sm)] border border-border bg-background text-muted-foreground hover:text-foreground"
                          >
                            {copiedKey === "cci" ? (
                              <Check className="size-3.5 text-success" aria-hidden="true" />
                            ) : (
                              <Copy className="size-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </GroupRow>
                    </>
                  )}

                  <GroupRow>
                    <span className="text-[13.5px] text-muted-foreground">
                      Monto exacto
                    </span>
                    <span className="font-mono text-[14px] font-semibold text-foreground">
                      {priceDisplay}
                    </span>
                  </GroupRow>

                  <GroupRow>
                    <span className="text-[13.5px] text-muted-foreground">
                      Mensaje del pago
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[13.5px] font-medium text-foreground">
                        {payment.paymentReference}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy("ref", "Mensaje", payment.paymentReference)
                        }
                        aria-label="Copiar mensaje del pago"
                        className="inline-flex size-7 items-center justify-center rounded-[var(--radius-sm)] border border-border bg-background text-muted-foreground hover:text-foreground"
                      >
                        {copiedKey === "ref" ? (
                          <Check className="size-3.5 text-success" aria-hidden="true" />
                        ) : (
                          <Copy className="size-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </GroupRow>
                </GroupList>
              </GroupCard>

              {/* Grupo 2: Carga del comprobante */}
              <GroupCard>
                <GroupHeader>
                  <span className="text-[14px] font-medium text-foreground">
                    Envía tu comprobante
                  </span>
                </GroupHeader>

                <GroupList className="divide-y-0">
                  <div className="flex flex-col gap-4 p-4">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileChange}
                      className="sr-only"
                      aria-label="Subir captura del pago"
                    />

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                      className={cn(
                        "flex flex-col items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-dashed px-4 py-5 text-center transition-colors",
                        receiptUrl
                          ? "border-success/50 bg-success-subtle/40"
                          : "border-border bg-background hover:border-foreground/40"
                      )}
                    >
                      {isUploading ? (
                        <>
                          <Loader2
                            className="size-5 animate-spin text-muted-foreground"
                            aria-hidden="true"
                          />
                          <span className="text-[13.5px] font-medium text-foreground">
                            Subiendo captura...
                          </span>
                        </>
                      ) : receiptUrl ? (
                        <>
                          <FileCheck2
                            className="size-5 text-success"
                            aria-hidden="true"
                          />
                          <span className="text-[13.5px] font-medium text-foreground">
                            {uploadedFileName || "Captura lista para enviar"}
                          </span>
                          <span className="text-[12px] text-muted-foreground">
                            Haz clic si deseas cambiar la imagen
                          </span>
                        </>
                      ) : (
                        <>
                          <Upload
                            className="size-5 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <span className="text-[13.5px] font-medium text-foreground">
                            Subir captura del pago
                          </span>
                          <span className="text-[12px] text-muted-foreground">
                            JPG o PNG · también vale el número de operación
                          </span>
                        </>
                      )}
                    </button>

                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="payment-op-code"
                        className="text-[13px] font-medium text-foreground"
                      >
                        N.° de operación (opcional)
                      </label>
                      <input
                        id="payment-op-code"
                        name="operationCode"
                        type="text"
                        placeholder="Ej. 04582193"
                        value={operationCode}
                        onChange={(e) => setOperationCode(e.target.value)}
                        className="h-10 w-full rounded-[var(--radius-sm)] border border-border bg-background px-3 font-mono text-[14px] text-foreground placeholder:text-muted-foreground/70 focus:border-foreground focus:outline-none"
                      />
                    </div>
                  </div>
                </GroupList>
              </GroupCard>

              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-[var(--radius-md)] border border-danger/25 bg-danger-subtle px-4 py-3 text-[13px] leading-[1.45] text-danger-foreground"
                >
                  {errorMessage}
                </div>
              )}
            </form>
          </main>

          <footer className="sticky bottom-0 z-20 border-t border-border bg-background/95 backdrop-blur px-4 py-3.5 sm:px-6">
            <div className="mx-auto flex max-w-[460px] flex-col gap-2">
              <Button
                type="submit"
                form="payment-receipt-form"
                disabled={isSubmitting || isUploading}
                className="w-full"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    <span>Enviando comprobante...</span>
                  </>
                ) : (
                  <span>Enviar comprobante</span>
                )}
              </Button>
              <a
                href={checkout.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({
                  variant: "ghost",
                  className: "w-full",
                })}
              >
                <MessageCircle className="size-4" aria-hidden="true" />
                <span>Prefiero enviarlo por WhatsApp</span>
              </a>
            </div>
          </footer>
        </>
      )}

      {/* R4 · Pendiente de confirmación */}
      {!showPaymentForm && checkout.stage === "UNDER_REVIEW" && (
        <main className="flex-1 flex items-center justify-center px-4 py-10 sm:px-6">
          <div className="flex w-full max-w-[420px] flex-col items-center gap-6 text-center">
            <div className="flex flex-col items-center gap-3">
              <div className="flex size-14 items-center justify-center rounded-full bg-warning-subtle text-warning">
                <Clock className="size-[26px]" aria-hidden="true" />
              </div>
              <StatusBadge label="Pendiente de confirmación" tone="warning" />
              <h1 className="type-h1 text-foreground">
                Recibimos tu comprobante
              </h1>
              <p className="text-[14px] leading-[1.5] text-muted-foreground">
                {org.name} lo revisa en horario de oficina, normalmente el mismo
                día. Te avisamos por correo y WhatsApp apenas se confirme.
              </p>
            </div>

            <GroupCard className="w-full text-left">
              <GroupHeader>
                <span className="text-[14px] font-medium text-foreground">
                  Tu matrícula
                </span>
              </GroupHeader>
              <GroupList>
                <GroupRow>
                  <span className="text-[13.5px] text-muted-foreground">
                    Curso
                  </span>
                  <span className="text-[13.5px] font-medium text-foreground text-right">
                    {course.title}
                  </span>
                </GroupRow>
                <GroupRow>
                  <span className="text-[13.5px] text-muted-foreground">
                    Monto
                  </span>
                  <span className="font-mono text-[13.5px] font-medium text-foreground">
                    {priceDisplay}
                  </span>
                </GroupRow>
                <GroupRow>
                  <span className="text-[13.5px] text-muted-foreground">
                    Método
                  </span>
                  <span className="font-mono text-[13.5px] text-foreground">
                    {submittedMethodText}
                  </span>
                </GroupRow>
                <GroupRow>
                  <span className="text-[13.5px] text-muted-foreground">
                    Enviado
                  </span>
                  <span className="text-[13.5px] text-foreground">
                    {formatDateTimePe(payment.submittedAtIso)}
                  </span>
                </GroupRow>
              </GroupList>
            </GroupCard>

            <div className="flex w-full flex-col gap-2">
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                onClick={() => setReceiptModalOpen(true)}
              >
                Ver mi comprobante
              </Button>
              <a
                href={checkout.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({
                  variant: "ghost",
                  className: "w-full",
                })}
              >
                <MessageCircle className="size-4" aria-hidden="true" />
                <span>Escribir a {org.name}</span>
              </a>
            </div>
          </div>
        </main>
      )}

      {/* R5 · Observado */}
      {!showPaymentForm && checkout.stage === "OBSERVED" && (
        <main className="flex-1 flex items-center justify-center px-4 py-10 sm:px-6">
          <div className="flex w-full max-w-[420px] flex-col items-center gap-6 text-center">
            <div className="flex flex-col items-center gap-3">
              <div className="flex size-14 items-center justify-center rounded-full bg-danger-subtle text-danger">
                <AlertTriangle className="size-[26px]" aria-hidden="true" />
              </div>
              <StatusBadge label="Observado" tone="danger" />
              <h1 className="type-h1 text-foreground">
                Tu pago necesita una corrección
              </h1>
              <p className="text-[14px] leading-[1.5] text-muted-foreground">
                {org.name} no pudo confirmarlo. Revisa el motivo y vuelve a
                enviar el comprobante; tu matrícula sigue reservada.
              </p>
            </div>

            <GroupCard className="w-full text-left">
              <GroupHeader>
                <span className="text-[14px] font-medium text-foreground">
                  Tu matrícula
                </span>
              </GroupHeader>
              <GroupList>
                <GroupRow>
                  <span className="text-[13.5px] text-muted-foreground">
                    Curso
                  </span>
                  <span className="text-[13.5px] font-medium text-foreground text-right">
                    {course.title}
                  </span>
                </GroupRow>
                {payment.amountReceivedPen !== null && (
                  <GroupRow>
                    <span className="text-[13.5px] text-muted-foreground">
                      Monto recibido
                    </span>
                    <span className="font-mono text-[13.5px] font-medium text-danger-foreground">
                      {formatPricePen(payment.amountReceivedPen)}
                    </span>
                  </GroupRow>
                )}
                <GroupRow>
                  <span className="text-[13.5px] text-muted-foreground">
                    Monto del curso
                  </span>
                  <span className="font-mono text-[13.5px] font-medium text-foreground">
                    {priceDisplay}
                  </span>
                </GroupRow>
              </GroupList>
            </GroupCard>

            <div className="w-full rounded-[var(--radius-md)] border border-danger/25 bg-danger-subtle px-4 py-3.5 text-left text-[13.5px] leading-[1.45] text-danger-foreground">
              Motivo: «
              {payment.observedReason ||
                "Verifica el monto o número de operación enviado."}
              » — {org.name}
            </div>

            <div className="flex w-full flex-col gap-2">
              <Button
                type="button"
                className="w-full"
                onClick={() => setIsResubmitting(true)}
              >
                Enviar nuevo comprobante
              </Button>
              <a
                href={checkout.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({
                  variant: "ghost",
                  className: "w-full",
                })}
              >
                <MessageCircle className="size-4" aria-hidden="true" />
                <span>Consultar por WhatsApp</span>
              </a>
            </div>
          </div>
        </main>
      )}

      {/* R6 · Acceso habilitado */}
      {!showPaymentForm && checkout.stage === "ENABLED" && (
        <main className="flex-1 flex items-center justify-center px-4 py-10 sm:px-6">
          <div className="flex w-full max-w-[420px] flex-col items-center gap-6 text-center">
            <div className="flex flex-col items-center gap-3">
              <div className="flex size-14 items-center justify-center rounded-full bg-success-subtle text-success">
                <CheckCircle2 className="size-[26px]" aria-hidden="true" />
              </div>
              <StatusBadge label="Pago confirmado" tone="success" />
              <h1 className="type-h1 text-foreground">
                Listo, {student.firstName}. Ya puedes empezar.
              </h1>
              <p className="text-[14px] leading-[1.5] text-muted-foreground">
                {org.name} confirmó tu pago. Te enviamos el acceso a{" "}
                <span className="font-medium text-foreground">
                  {student.email}
                </span>
                ; si es tu primera vez, crea tu contraseña desde ese correo.
              </p>
            </div>

            <GroupCard className="w-full text-left">
              <GroupHeader>
                <span className="text-[14px] font-medium text-foreground">
                  Tu matrícula
                </span>
              </GroupHeader>
              <GroupList>
                <GroupRow>
                  <span className="text-[13.5px] text-muted-foreground">
                    Curso
                  </span>
                  <span className="text-[13.5px] font-medium text-foreground text-right">
                    {course.title}
                  </span>
                </GroupRow>
                <GroupRow>
                  <span className="text-[13.5px] text-muted-foreground">
                    Confirmado
                  </span>
                  <span className="text-[13.5px] text-foreground">
                    {formatDateTimePe(payment.activatedAtIso)}
                  </span>
                </GroupRow>
                {(payment.receiptNumber || payment.operationCode) && (
                  <GroupRow>
                    <span className="text-[13.5px] text-muted-foreground">
                      Comprobante
                    </span>
                    <span className="font-mono text-[13.5px] font-medium text-foreground">
                      {payment.receiptNumber || payment.operationCode}
                    </span>
                  </GroupRow>
                )}
              </GroupList>
            </GroupCard>

            <Link
              href={`/campus/cursos/${course.slug}`}
              className={buttonVariants({ className: "w-full" })}
            >
              Ir a mi curso
            </Link>
          </div>
        </main>
      )}

      {/* Modal simple para ver el comprobante registrado en R4 */}
      {receiptModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="receipt-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/35 px-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-[400px] rounded-[var(--radius-lg)] border border-border bg-popover p-5 shadow-lg">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-border">
              <h2
                id="receipt-dialog-title"
                className="text-[15px] font-semibold text-foreground"
              >
                Comprobante enviado
              </h2>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setReceiptModalOpen(false)}
                className="inline-flex size-8 items-center justify-center rounded-[var(--radius-sm)] text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-2.5 text-[13.5px]">
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Método</span>
                <span className="font-mono font-medium text-foreground">
                  {submittedMethodText}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Referencia</span>
                <span className="font-mono text-foreground">
                  {payment.paymentReference}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Enviado</span>
                <span className="text-foreground">
                  {formatDateTimePe(payment.submittedAtIso)}
                </span>
              </div>

              {isExternalReceipt && payment.receiptUrl ? (
                <a
                  href={payment.receiptUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({
                    variant: "secondary",
                    className: "mt-3 w-full",
                  })}
                >
                  <span>Abrir imagen adjunta</span>
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              ) : (
                <p className="mt-2 rounded-[var(--radius-sm)] bg-muted px-3 py-2 text-[12px] text-muted-foreground">
                  {payment.receiptUrl
                    ? "Captura adjuntada y registrada para validación por la organización."
                    : "Comprobante registrado mediante código de operación."}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

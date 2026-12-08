"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { requestEnrollmentV2Action } from "@/features/enrollment/actions";
import { OrgMark } from "@/components/avala/org-mark";
import {
  GroupCard,
  GroupHeader,
  GroupList,
} from "@/components/avala/group-card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface EnrollmentRequestFormProps {
  organization: {
    slug: string;
    name: string;
    accentColor: string;
    initials: string | null;
    logoUrl: string | null;
  };
  course: {
    id: string;
    slug: string;
    title: string;
    hours: number;
    level: string;
    pricePen: number | null;
  };
  defaultValues?: {
    fullName?: string;
    email?: string;
    documentNumber?: string;
  };
}

export function EnrollmentRequestForm({
  organization,
  course,
  defaultValues,
}: EnrollmentRequestFormProps) {
  const router = useRouter();
  const [fullName, setFullName] = React.useState(defaultValues?.fullName ?? "");
  const [documentNumber, setDocumentNumber] = React.useState(
    defaultValues?.documentNumber ?? ""
  );
  const [email, setEmail] = React.useState(defaultValues?.email ?? "");
  const [phone, setPhone] = React.useState("");
  const [acceptedTerms, setAcceptedTerms] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const priceDisplay =
    course.pricePen !== null && course.pricePen > 0
      ? `S/ ${course.pricePen.toFixed(2)}`
      : "Gratuito";

  const dniPreview = React.useMemo(() => {
    const clean = documentNumber.replace(/\D/g, "");
    if (clean.length >= 4) {
      return `••••${clean.slice(-4)}`;
    }
    return "••••5821";
  }, [documentNumber]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    if (!acceptedTerms) {
      setErrorMessage("Debes aceptar los términos y la política de privacidad.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await requestEnrollmentV2Action({
        courseId: course.id,
        fullName,
        documentNumber,
        email,
        phone,
        acceptedTerms,
      });

      if (!res.success || !res.accessToken) {
        const msg =
          res.error || "No pudimos registrar tu solicitud. Revisa tus datos.";
        setErrorMessage(msg);
        toast.error(msg);
        return;
      }

      toast.success("Solicitud registrada. Ahora completa el pago.");
      router.push(`/m/${res.accessToken}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Barra superior compacta con regreso y chip de organización */}
      <header className="sticky top-0 z-20 h-14 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-full max-w-[720px] items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href={`/o/${organization.slug}/cursos/${course.slug}`}
              aria-label="Volver al curso"
              className="inline-flex size-9 items-center justify-center rounded-[var(--radius-sm)] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
            </Link>
            <div className="inline-flex h-8 min-w-0 items-center gap-2 rounded-full border border-border bg-popover pl-2 pr-3">
              <OrgMark
                name={organization.name}
                accentColor={organization.accentColor}
                initials={organization.initials}
                logoUrl={organization.logoUrl}
                size="xs"
              />
              <span className="truncate text-[13px] font-medium text-foreground">
                {organization.name}
              </span>
            </div>
          </div>

          <span className="font-mono text-[13px] font-semibold text-foreground shrink-0">
            {priceDisplay}
          </span>
        </div>
      </header>

      {/* Contenido principal */}
      <main className="flex-1 px-4 py-7 sm:px-6 sm:py-10 pb-28">
        <form
          id="enrollment-request-form"
          onSubmit={handleSubmit}
          className="mx-auto flex w-full max-w-[440px] flex-col gap-6"
          noValidate
        >
          {/* Resumen breve del curso elegido */}
          <GroupCard>
            <GroupHeader>
              <span className="truncate text-[13px] font-medium text-foreground">
                {course.title}
              </span>
              <span className="font-mono text-[12px] text-muted-foreground shrink-0">
                {course.hours} h · {course.level}
              </span>
            </GroupHeader>
          </GroupCard>

          <div className="flex flex-col gap-1.5">
            <h1 className="type-h1 text-foreground">Tus datos</h1>
            <p className="text-[14px] leading-[1.45] text-muted-foreground">
              Así aparecerán en tu certificado.
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-danger/25 bg-danger-subtle px-3.5 py-3 text-[13px] leading-[1.45] text-danger-foreground"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          <GroupCard>
            <GroupList className="divide-y-0">
              <div className="flex flex-col gap-4 p-5">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="enroll-fullname"
                    className="text-[13px] font-medium text-foreground"
                  >
                    Nombres y apellidos
                  </label>
                  <input
                    id="enroll-fullname"
                    name="fullName"
                    type="text"
                    required
                    autoComplete="name"
                    placeholder="Rosa Quispe Huamán"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="h-10 w-full rounded-[var(--radius-sm)] border border-border bg-background px-3 text-[14px] text-foreground placeholder:text-muted-foreground/70 focus:border-foreground focus:outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="enroll-dni"
                    className="text-[13px] font-medium text-foreground"
                  >
                    DNI
                  </label>
                  <input
                    id="enroll-dni"
                    name="documentNumber"
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    required
                    placeholder="45895821"
                    value={documentNumber}
                    onChange={(e) =>
                      setDocumentNumber(e.target.value.replace(/\D/g, "").slice(0, 8))
                    }
                    aria-describedby="enroll-dni-help"
                    className="h-10 w-full rounded-[var(--radius-sm)] border border-border bg-background px-3 font-mono text-[14px] text-foreground placeholder:text-muted-foreground/70 focus:border-foreground focus:outline-none"
                  />
                  <p
                    id="enroll-dni-help"
                    className="text-[12px] leading-[1.4] text-muted-foreground"
                  >
                    8 dígitos. Solo lo verá la organización; en público se muestra{" "}
                    <span className="font-mono text-foreground">{dniPreview}</span>.
                  </p>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="enroll-email"
                    className="text-[13px] font-medium text-foreground"
                  >
                    Correo
                  </label>
                  <input
                    id="enroll-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="rosa.quispe@correo.pe"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    aria-describedby="enroll-email-help"
                    className="h-10 w-full rounded-[var(--radius-sm)] border border-border bg-background px-3 text-[14px] text-foreground placeholder:text-muted-foreground/70 focus:border-foreground focus:outline-none"
                  />
                  <p
                    id="enroll-email-help"
                    className="text-[12px] leading-[1.4] text-muted-foreground"
                  >
                    Aquí te llegan las instrucciones y tu acceso.
                  </p>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="enroll-phone"
                    className="text-[13px] font-medium text-foreground"
                  >
                    Celular (WhatsApp)
                  </label>
                  <input
                    id="enroll-phone"
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    required
                    autoComplete="tel"
                    placeholder="987 654 321"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="h-10 w-full rounded-[var(--radius-sm)] border border-border bg-background px-3 font-mono text-[14px] text-foreground placeholder:text-muted-foreground/70 focus:border-foreground focus:outline-none"
                  />
                </div>
              </div>
            </GroupList>
          </GroupCard>

          <label
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-[var(--radius-md)] border border-border bg-popover px-4 py-3.5 text-[13px] leading-[1.45] text-foreground transition-colors",
              acceptedTerms && "border-foreground/30"
            )}
          >
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 size-4 rounded border-border accent-primary"
            />
            <span>Acepto los términos y la política de privacidad</span>
          </label>
        </form>
      </main>

      {/* Pie fijo con la acción principal única */}
      <footer className="sticky bottom-0 z-20 border-t border-border bg-background/95 backdrop-blur px-4 py-3.5 sm:px-6">
        <div className="mx-auto max-w-[440px]">
          <Button
            type="submit"
            form="enrollment-request-form"
            disabled={isSubmitting}
            className="w-full"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>Registrando solicitud...</span>
              </>
            ) : (
              <>
                <span>Continuar al pago</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </>
            )}
          </Button>
        </div>
      </footer>
    </div>
  );
}

"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeft, ExternalLink, FileText, Check, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import type { PublicProfileSettingsDto } from "@/features/public-profile/types";
import {
  checkSlugAvailabilityAction,
  toggleCertificateVisibilityAction,
  togglePublicVisibilityAction,
  updatePublicDetailsAction,
  updatePublicSlugAction,
} from "@/features/public-profile/actions";
import { GroupCard, GroupHeader, GroupList, GroupRow } from "@/components/avala/group-card";
import { Switch } from "@/components/ui/switch";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { siteHref } from "@/lib/site-url";

interface PublicProfileSettingsClientProps {
  initialSettings: PublicProfileSettingsDto;
}

export function PublicProfileSettingsClient({ initialSettings }: PublicProfileSettingsClientProps) {
  const [settings, setSettings] = React.useState(initialSettings);
  const [showConsentNotice, setShowConsentNotice] = React.useState(false);

  const [headline, setHeadline] = React.useState(initialSettings.headline);
  const [city, setCity] = React.useState(initialSettings.city);
  const [savingDetails, setSavingDetails] = React.useState(false);

  const [slugInput, setSlugInput] = React.useState(initialSettings.slug);
  const [slugCheck, setSlugCheck] = React.useState<{
    checking: boolean;
    available: boolean | null;
    reason?: string;
    normalized?: string;
  }>({ checking: false, available: null });
  const [savingSlug, setSavingSlug] = React.useState(false);

  const shownCount = settings.certificates.filter((c) => c.shownOnProfile).length;
  const totalCount = settings.certificates.length;

  const handleVisibilityToggle = async (
    field: "publicEnabled" | "publicShowGrades" | "publicShowCity" | "publicIndexable",
    nextValue: boolean,
  ) => {
    // Al activar el perfil por primera vez, mostrar el consentimiento breve (Ley 29733)
    if (field === "publicEnabled" && nextValue && !settings.publicConsentAt) {
      setShowConsentNotice(true);
      return;
    }

    const previous = settings[field];
    setSettings((prev) => ({ ...prev, [field]: nextValue }));

    const res = await togglePublicVisibilityAction(field, nextValue);
    if (!res.success) {
      setSettings((prev) => ({ ...prev, [field]: previous }));
      toast.error(res.error || "No se pudo actualizar el ajuste");
      return;
    }

    toast.success("Ajuste guardado");
  };

  const confirmActivationConsent = async () => {
    setShowConsentNotice(false);
    setSettings((prev) => ({
      ...prev,
      publicEnabled: true,
      publicConsentAt: new Date().toISOString(),
    }));

    const res = await togglePublicVisibilityAction("publicEnabled", true);
    if (!res.success) {
      setSettings((prev) => ({
        ...prev,
        publicEnabled: false,
        publicConsentAt: null,
      }));
      toast.error(res.error || "No se pudo activar el perfil");
      return;
    }

    toast.success("Perfil público activado");
  };

  const handleCertificateToggle = async (certId: string, nextValue: boolean) => {
    setSettings((prev) => ({
      ...prev,
      certificates: prev.certificates.map((c) =>
        c.id === certId ? { ...c, shownOnProfile: nextValue } : c,
      ),
    }));

    const res = await toggleCertificateVisibilityAction(certId, nextValue, settings.slug);
    if (!res.success) {
      setSettings((prev) => ({
        ...prev,
        certificates: prev.certificates.map((c) =>
          c.id === certId ? { ...c, shownOnProfile: !nextValue } : c,
        ),
      }));
      toast.error(res.error || "No se pudo actualizar el certificado");
      return;
    }

    toast.success(nextValue ? "Certificado visible en tu perfil" : "Certificado oculto del perfil");
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDetails(true);
    try {
      const res = await updatePublicDetailsAction({ headline, city });
      if (!res.success) {
        toast.error(res.error || "No se pudieron guardar tus datos");
        return;
      }
      setSettings((prev) => ({ ...prev, headline, city }));
      toast.success("Datos del perfil guardados");
    } finally {
      setSavingDetails(false);
    }
  };

  const slugTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleSlugChange = (nextRaw: string) => {
    setSlugInput(nextRaw);
    if (slugTimerRef.current) clearTimeout(slugTimerRef.current);

    const trimmed = nextRaw.trim().toLowerCase();
    if (!trimmed || trimmed === settings.slug) {
      setSlugCheck({ checking: false, available: null });
      return;
    }

    setSlugCheck({ checking: true, available: null });
    slugTimerRef.current = setTimeout(async () => {
      const result = await checkSlugAvailabilityAction(trimmed);
      setSlugCheck({
        checking: false,
        available: result.valid && result.available,
        reason: result.reason,
        normalized: result.normalized,
      });
    }, 300);
  };

  React.useEffect(() => {
    return () => {
      if (slugTimerRef.current) clearTimeout(slugTimerRef.current);
    };
  }, []);

  const handleSaveSlug = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSlug(true);
    try {
      const res = await updatePublicSlugAction(slugInput);
      if (!res.success || !res.slug) {
        toast.error(res.error || "No se pudo cambiar el enlace");
        return;
      }
      setSlugInput(res.slug);
      setSettings((prev) => ({
        ...prev,
        slug: res.slug!,
        slugChangedRecently: true,
        daysUntilNextSlugChange: 30,
      }));
      setSlugCheck({ checking: false, available: null });
      toast.success("Enlace actualizado");
    } finally {
      setSavingSlug(false);
    }
  };

  const handleCopyProfileLink = async () => {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/p/${settings.slug}`
        : `https://avala.pe/p/${settings.slug}`;

    try {
      await navigator.clipboard.writeText(url);
      toast.success("Enlace del perfil copiado");
    } catch {
      toast.error("No se pudo copiar el enlace");
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-6 pb-16">
      {/* Cabecera tipo P2 */}
      <div className="flex flex-col gap-2">
        <Link
          href="/aula/perfil"
          className="text-muted-foreground hover:text-foreground inline-flex w-fit items-center gap-1.5 text-[14px] transition-colors"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          <span>Cuenta</span>
        </Link>
        <h1 className="type-display-l text-foreground">Tu perfil público</h1>
        <p className="text-muted-foreground text-[14px] leading-[1.45]">
          Tú decides qué se ve. El DNI nunca se muestra completo.
        </p>
      </div>

      {/* Consentimiento opt-in Ley 29733 */}
      {showConsentNotice && (
        <div
          role="dialog"
          aria-labelledby="consent-title"
          className="border-border bg-muted space-y-3 rounded-[var(--radius-xl)] border p-4"
        >
          <h2 id="consent-title" className="type-h3 text-foreground">
            Consentimiento de visibilidad pública (Ley 29733)
          </h2>
          <p className="text-muted-foreground text-[14px] leading-[1.45]">
            Al activar tu perfil público autorizas mostrar tu nombre, titular, certificados
            seleccionados y estado de verificación en{" "}
            <span className="text-foreground font-mono">avala.pe/p/{settings.slug}</span>. Puedes
            desactivarlo en cualquier momento y responderá 404 al instante.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={confirmActivationConsent}>
              Aceptar y activar perfil
            </Button>
            <Button type="button" variant="secondary" onClick={() => setShowConsentNotice(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}

      {/* Grupo 1: Visibilidad */}
      <GroupCard>
        <GroupHeader>
          <span className="text-foreground text-[14px] font-medium">Visibilidad</span>
        </GroupHeader>
        <GroupList>
          <GroupRow>
            <div className="flex min-w-0 flex-col gap-0.5 pr-2">
              <label
                htmlFor="switch-public-enabled"
                className="text-foreground cursor-pointer text-[14px] font-medium"
              >
                Perfil público activo
              </label>
              <span className="text-muted-foreground truncate font-mono text-[12px]">
                avala.pe/p/{settings.slug}
              </span>
            </div>
            <Switch
              id="switch-public-enabled"
              checked={settings.publicEnabled}
              onCheckedChange={(checked) => handleVisibilityToggle("publicEnabled", checked)}
            />
          </GroupRow>

          <GroupRow>
            <label
              htmlFor="switch-show-grades"
              className="text-foreground flex-1 cursor-pointer text-[16px] font-normal"
            >
              Mostrar notas
            </label>
            <Switch
              id="switch-show-grades"
              checked={settings.publicShowGrades}
              onCheckedChange={(checked) => handleVisibilityToggle("publicShowGrades", checked)}
            />
          </GroupRow>

          <GroupRow>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5 pr-2">
              <label
                htmlFor="switch-indexable"
                className="text-foreground cursor-pointer text-[16px] font-normal"
              >
                Permitir que aparezca en buscadores
              </label>
              <span className="text-muted-foreground text-[12px]">
                Desactivado por defecto (Google y otros buscadores no lo indexan).
              </span>
            </div>
            <Switch
              id="switch-indexable"
              checked={settings.publicIndexable}
              onCheckedChange={(checked) => handleVisibilityToggle("publicIndexable", checked)}
            />
          </GroupRow>

          <GroupRow>
            <label
              htmlFor="switch-show-city"
              className="text-foreground flex-1 cursor-pointer text-[16px] font-normal"
            >
              Mostrar ciudad
            </label>
            <Switch
              id="switch-show-city"
              checked={settings.publicShowCity}
              onCheckedChange={(checked) => handleVisibilityToggle("publicShowCity", checked)}
            />
          </GroupRow>
        </GroupList>
      </GroupCard>

      {/* Grupo 2: Certificados en tu perfil */}
      <GroupCard>
        <GroupHeader>
          <span className="text-foreground text-[14px] font-medium">Certificados en tu perfil</span>
          <span className="text-muted-foreground text-[12px] tracking-[0.01em]">
            {shownCount} de {totalCount}
          </span>
        </GroupHeader>
        <GroupList>
          {settings.certificates.length === 0 ? (
            <div className="text-muted-foreground px-4 py-6 text-center text-[14px]">
              Aún no tienes certificados emitidos para mostrar.
            </div>
          ) : (
            settings.certificates.map((cert) => (
              <GroupRow key={cert.id}>
                <label
                  htmlFor={`cert-switch-${cert.id}`}
                  className={cn(
                    "min-w-0 flex-1 cursor-pointer pr-2 text-[14px] leading-[1.45]",
                    cert.isExpired ? "text-muted-foreground" : "text-foreground",
                  )}
                >
                  <span className="block truncate">
                    {cert.courseTitle}
                    {cert.isExpired ? " (vencido)" : ""}
                  </span>
                  <span className="text-muted-foreground block text-[12px]">
                    {cert.organizationName}
                  </span>
                </label>
                <Switch
                  id={`cert-switch-${cert.id}`}
                  checked={cert.shownOnProfile}
                  onCheckedChange={(checked) => handleCertificateToggle(cert.id, checked)}
                />
              </GroupRow>
            ))
          )}
        </GroupList>
      </GroupCard>

      {/* Grupo 3: Titular, ciudad y enlace */}
      <GroupCard>
        <GroupHeader>
          <span className="text-foreground text-[14px] font-medium">
            Información pública y enlace
          </span>
        </GroupHeader>
        <GroupList>
          <form onSubmit={handleSaveDetails} className="space-y-4 p-4">
            <div className="space-y-1.5">
              <label
                htmlFor="public-headline"
                className="text-foreground block text-[13px] font-medium"
              >
                Titular profesional (máx. 80 caracteres)
              </label>
              <input
                id="public-headline"
                type="text"
                maxLength={80}
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="Ej. Técnica en seguridad industrial"
                className="border-input bg-card text-foreground placeholder:text-disabled-foreground focus:border-ring focus:ring-ring/25 h-[42px] w-full rounded-[var(--radius-sm)] border px-3 text-[14px] focus:outline-none focus:ring-2"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="public-city"
                className="text-foreground block text-[13px] font-medium"
              >
                Ciudad (máx. 40 caracteres)
              </label>
              <input
                id="public-city"
                type="text"
                maxLength={40}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ej. Chiclayo"
                className="border-input bg-card text-foreground placeholder:text-disabled-foreground focus:border-ring focus:ring-ring/25 h-[42px] w-full rounded-[var(--radius-sm)] border px-3 text-[14px] focus:outline-none focus:ring-2"
              />
            </div>

            <Button
              type="submit"
              variant="secondary"
              disabled={savingDetails}
              className="w-full sm:w-auto"
            >
              {savingDetails ? "Procesando…" : "Guardar titular y ciudad"}
            </Button>
          </form>

          <form onSubmit={handleSaveSlug} className="space-y-3 p-4">
            <div className="space-y-1.5">
              <label
                htmlFor="public-slug"
                className="text-foreground block text-[13px] font-medium"
              >
                Enlace personalizado (editable 1 vez cada 30 días)
              </label>
              <div className="border-input bg-card focus-within:border-ring focus-within:ring-ring/25 flex h-[42px] items-center rounded-[var(--radius-sm)] border px-3 focus-within:ring-2">
                <span className="text-muted-foreground mr-1 select-none font-mono text-[13px]">
                  avala.pe/p/
                </span>
                <input
                  id="public-slug"
                  type="text"
                  maxLength={40}
                  disabled={settings.slugChangedRecently}
                  value={slugInput}
                  onChange={(e) => handleSlugChange(e.target.value)}
                  className="text-foreground flex-1 bg-transparent font-mono text-[14px] focus:outline-none disabled:opacity-60"
                />
              </div>

              {settings.slugChangedRecently && (
                <p className="text-muted-foreground text-[12px]">
                  Ya actualizaste tu enlace hace poco. Podrás volver a cambiarlo en{" "}
                  {settings.daysUntilNextSlugChange} días.
                </p>
              )}

              {!settings.slugChangedRecently && slugCheck.checking && (
                <p className="text-muted-foreground text-[12px]">Comprobando disponibilidad…</p>
              )}

              {!settings.slugChangedRecently &&
                !slugCheck.checking &&
                slugCheck.available === true && (
                  <p className="text-success-foreground inline-flex items-center gap-1 text-[12px]">
                    <Check className="size-3.5" aria-hidden="true" />
                    <span>Disponible como avala.pe/p/{slugCheck.normalized}</span>
                  </p>
                )}

              {!settings.slugChangedRecently &&
                !slugCheck.checking &&
                slugCheck.available === false && (
                  <p className="text-danger-foreground inline-flex items-center gap-1 text-[12px]">
                    <AlertCircle className="size-3.5" aria-hidden="true" />
                    <span>{slugCheck.reason || "No disponible"}</span>
                  </p>
                )}
            </div>

            {!settings.slugChangedRecently && (
              <Button
                type="submit"
                variant="secondary"
                disabled={
                  savingSlug ||
                  slugInput.trim().toLowerCase() === settings.slug ||
                  slugCheck.available === false
                }
                className="w-full sm:w-auto"
              >
                {savingSlug ? "Procesando…" : "Actualizar enlace"}
              </Button>
            )}
          </form>
        </GroupList>
      </GroupCard>

      {/* Acciones principales */}
      <div className="flex flex-col gap-2">
        <Button type="button" onClick={handleCopyProfileLink} className="w-full">
          <FileText className="size-5" aria-hidden="true" />
          <span>Copiar enlace del perfil</span>
        </Button>

        <Link
          href={siteHref(`/p/${encodeURIComponent(settings.slug)}`)}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({
            variant: "ghost",
            className: "w-full",
          })}
        >
          <span>Ver como lo ven otros</span>
          <ExternalLink className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

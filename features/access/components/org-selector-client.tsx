"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { OrgSelectorItem } from "@/features/access/types";
import { selectOrganizationAction } from "@/features/access/actions";
import { OrgMark } from "@/components/avala/org-mark";
import {
  GroupCard,
  GroupHeader,
  GroupList,
} from "@/components/avala/group-card";

interface OrgSelectorClientProps {
  firstName: string;
  organizations: OrgSelectorItem[];
}

export function OrgSelectorClient({
  firstName,
  organizations,
}: OrgSelectorClientProps) {
  const router = useRouter();
  const [rememberAsDefault, setRememberAsDefault] = React.useState(true);
  const [selectingId, setSelectingId] = React.useState<string | null>(null);

  const handleSelect = async (organizationId: string) => {
    setSelectingId(organizationId);
    try {
      const res = await selectOrganizationAction(
        organizationId,
        rememberAsDefault
      );
      if (!res.success) {
        toast.error(res.error || "No se pudo abrir la organización.");
        setSelectingId(null);
        return;
      }
      router.push("/campus");
      router.refresh();
    } catch {
      toast.error("Error al seleccionar organización.");
      setSelectingId(null);
    }
  };

  return (
    <div className="flex w-full max-w-[440px] flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="type-display-l text-foreground">
          ¿Dónde quieres entrar?
        </h1>
        <p className="text-[14px] leading-[1.45] text-muted-foreground">
          Hola, {firstName}. Estás en {organizations.length} organizaciones.
        </p>
      </div>

      <GroupCard>
        <GroupHeader>
          <span className="text-[14px] font-medium text-foreground">
            Tus organizaciones
          </span>
          <span className="text-[12px] text-muted-foreground">
            {organizations.length}
          </span>
        </GroupHeader>
        <GroupList>
          {organizations.map((org) => {
            const busy = selectingId === org.organizationId;
            return (
              <button
                key={org.organizationId}
                type="button"
                disabled={Boolean(selectingId)}
                onClick={() => handleSelect(org.organizationId)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-60 cursor-pointer"
              >
                <OrgMark
                  name={org.name}
                  accentColor={org.accentColor}
                  initials={org.initials}
                  size="md"
                  className="size-9"
                />
                <div className="flex flex-1 flex-col gap-0.5 min-w-0">
                  <span className="text-[14px] font-medium leading-[1.3] text-foreground truncate">
                    {org.name}
                  </span>
                  <span className="text-[12px] leading-[1.4] tracking-[0.01em] text-muted-foreground">
                    {org.summaryLine}
                  </span>
                </div>
                {busy ? (
                  <Loader2
                    className="size-4 shrink-0 animate-spin text-muted-foreground"
                    aria-hidden="true"
                  />
                ) : (
                  <ChevronRight
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </GroupList>
      </GroupCard>

      <label className="flex items-center gap-2.5 px-1 text-[14px] text-foreground cursor-pointer">
        <input
          type="checkbox"
          checked={rememberAsDefault}
          onChange={(e) => setRememberAsDefault(e.target.checked)}
          className="size-4 rounded-[var(--radius-xs)] accent-primary cursor-pointer"
        />
        <span>Entrar siempre a la última que usé</span>
      </label>

      <p className="text-center text-[12px] tracking-[0.01em] text-muted-foreground pt-2">
        Puedes cambiar de organización cuando quieras desde Cuenta.
      </p>
    </div>
  );
}

"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronDown } from "lucide-react";
import type { GroupOption } from "@/server/services/teacher-panel.service";

/** Selector de grupo (P5d): cambia `?grupo=` y conserva el resto de filtros. */
export function GroupSelect({ groups, selectedId }: { groups: GroupOption[]; selectedId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <div className="bg-popover border-input focus-within:ring-ring relative flex h-11 min-w-0 items-center rounded-[var(--radius-sm)] border focus-within:ring-2 sm:w-[340px]">
      <label htmlFor="grupo-select" className="sr-only">
        Grupo
      </label>
      <select
        id="grupo-select"
        value={selectedId}
        onChange={(e) => {
          const p = new URLSearchParams(params.toString());
          p.set("grupo", e.target.value);
          router.push(`${pathname}?${p.toString()}`);
        }}
        className="text-foreground h-full w-full min-w-0 cursor-pointer appearance-none truncate bg-transparent pl-3 pr-9 text-[14px] font-medium outline-none"
      >
        {groups.map((g) => (
          <option key={g.id} value={g.id}>
            {g.label}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden
        className="text-muted-foreground pointer-events-none absolute right-3 size-4"
      />
    </div>
  );
}

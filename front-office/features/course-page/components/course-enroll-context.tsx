"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import type { CoursePageGroup } from "@/features/course-page/types";
import type { SheetHandle } from "@/components/avala/site/sheet";

export interface GroupLabels {
  name: string;
  /** "15 al 30 dic" */
  when: string;
  /** "Grupo diciembre · desde el 15 dic" */
  short: string;
  /** "mar 15 dic" */
  start: string;
}

interface Ctx {
  groups: CoursePageGroup[];
  labels: Record<string, GroupLabels>;
  selected: CoursePageGroup | null;
  select: (id: string) => void;
  /** Cambia en cada selección: dispara el destello de los textos que dependen del grupo. */
  flashKey: number;
  price: number | null;
  sheet: React.RefObject<SheetHandle | null>;
  openSheet: () => void;
}

const C = createContext<Ctx | null>(null);

export function useCourseEnroll() {
  const v = useContext(C);
  if (!v) throw new Error("useCourseEnroll fuera de CourseEnrollProvider");
  return v;
}

export function CourseEnrollProvider({
  groups,
  labels,
  coursePrice,
  children,
}: {
  groups: CoursePageGroup[];
  labels: Record<string, GroupLabels>;
  coursePrice: number | null;
  children: React.ReactNode;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(() => groups.find((g) => g.open)?.id ?? null);
  const [flashKey, setFlashKey] = useState(0);
  const sheet = useRef<SheetHandle | null>(null);

  const select = useCallback((id: string) => {
    setSelectedId(id);
    setFlashKey((k) => k + 1);
  }, []);

  const selected = groups.find((g) => g.id === selectedId) ?? null;
  const price = selected ? selected.pricePen : coursePrice;
  const openSheet = useCallback(() => sheet.current?.open(), []);

  const value = useMemo(
    () => ({ groups, labels, selected, select, flashKey, price, sheet, openSheet }),
    [groups, labels, selected, select, flashKey, price, openSheet]
  );
  return <C.Provider value={value}>{children}</C.Provider>;
}

/** Texto que depende del grupo elegido; destella al cambiar (como en el prototipo). */
export function GroupText({ k, fallback = "" }: { k: keyof GroupLabels; fallback?: string }) {
  const { selected, labels, flashKey } = useCourseEnroll();
  const text = selected ? labels[selected.id]?.[k] ?? fallback : fallback;
  return (
    <span key={flashKey} className={flashKey ? "flash" : undefined}>
      {text}
    </span>
  );
}

export function formatPrice(n: number | null, decimals = false) {
  if (n === null || n <= 0) return "Gratis";
  return `S/ ${n.toLocaleString("es-PE", {
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

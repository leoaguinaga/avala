"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronRight, Play, Search, ShieldCheck, X } from "lucide-react";
import type { PublicOrgCourseItem } from "@/features/organizations/types";
import { GroupCard, GroupHeader, GroupList } from "@/components/avala/group-card";
import { StatusBadge, StatusTone } from "@/components/avala/status-badge";
import { EmptyState } from "@/components/avala/empty-state";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface OrgCatalogClientProps {
  orgSlug: string;
  courses: PublicOrgCourseItem[];
  initialQuery?: string;
}

function formatPricePen(pricePen: number | null): string {
  if (pricePen === null || pricePen <= 0) return "Gratuito";
  return `S/ ${pricePen.toFixed(2)}`;
}

function getBadgeTone(badge: string): StatusTone {
  const lower = badge.toLowerCase();
  if (lower.includes("cupo") || lower.includes("último")) return "warning";
  return "info";
}

export function OrgCatalogClient({
  orgSlug,
  courses,
  initialQuery = "",
}: OrgCatalogClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [selectedCategory, setSelectedCategory] = React.useState<string>("Todos");
  const [query, setQuery] = React.useState<string>(
    searchParams.get("q") ?? initialQuery
  );

  const categories = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of courses) {
      counts.set(c.category, (counts.get(c.category) ?? 0) + 1);
    }
    return [
      { name: "Todos", count: courses.length },
      ...Array.from(counts.entries()).map(([name, count]) => ({ name, count })),
    ];
  }, [courses]);

  // Sincronizar búsqueda en ?q= sin recargar la página ni perder foco
  React.useEffect(() => {
    const trimmed = query.trim();
    const currentQ = searchParams.get("q") ?? "";
    if (trimmed === currentQ) return;

    const timer = setTimeout(() => {
      const next = new URLSearchParams(searchParams.toString());
      if (trimmed) {
        next.set("q", trimmed);
      } else {
        next.delete("q");
      }
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }, 180);

    return () => clearTimeout(timer);
  }, [query, pathname, router, searchParams]);

  const filtered = React.useMemo(() => {
    const qLower = query.trim().toLowerCase();
    return courses.filter((course) => {
      if (selectedCategory !== "Todos" && course.category !== selectedCategory) {
        return false;
      }
      if (qLower) {
        return course.title.toLowerCase().includes(qLower);
      }
      return true;
    });
  }, [courses, selectedCategory, query]);

  const groupedByCategory = React.useMemo(() => {
    const map = new Map<string, PublicOrgCourseItem[]>();
    for (const c of filtered) {
      const list = map.get(c.category) ?? [];
      list.push(c);
      map.set(c.category, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const clearFilters = () => {
    setSelectedCategory("Todos");
    setQuery("");
  };

  return (
    <div id="cursos" className="flex flex-col gap-6 w-full">
      {/* Barra de filtros: chips + búsqueda */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 w-full">
        <div className="relative -mx-2 px-2 overflow-x-auto no-scrollbar mask-fade-x md:mask-none md:mx-0 md:px-0">
          <div className="flex items-center gap-2 w-max py-0.5">
            {categories.map((cat) => {
              const active = selectedCategory === cat.name;
              return (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => setSelectedCategory(cat.name)}
                  className={cn(
                    "inline-flex h-[34px] items-center gap-2 rounded-full px-[14px] text-[14px] font-medium leading-[1.3] whitespace-nowrap transition-colors cursor-pointer shrink-0",
                    active
                      ? "bg-primary text-primary-foreground"
                      : "bg-popover border border-border text-foreground hover:bg-muted"
                  )}
                >
                  <span>{cat.name}</span>
                  <span
                    className={cn(
                      "text-[12px] font-normal",
                      active ? "text-primary-foreground/80" : "text-muted-foreground"
                    )}
                  >
                    {cat.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="relative w-full md:w-[280px] shrink-0">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-[15px] text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar curso"
            aria-label="Buscar curso por título"
            className="h-[38px] w-full rounded-[var(--radius-sm)] border border-border bg-popover pl-9 pr-8 text-[14px] text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/25"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Limpiar búsqueda"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </div>

      {/* Grupos de cursos por categoría */}
      {groupedByCategory.length === 0 ? (
        <EmptyState
          title="No encontramos cursos con ese filtro"
          description="Prueba con otra palabra en el buscador o vuelve a mostrar todas las categorías del catálogo."
          action={
            <Button variant="secondary" onClick={clearFilters}>
              Mostrar todos los cursos
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-6 w-full">
          {groupedByCategory.map(([categoryName, items]) => (
            <GroupCard key={categoryName}>
              <GroupHeader>
                <span className="text-[14px] font-medium text-foreground">
                  {categoryName}
                </span>
                <span className="text-[12px] text-muted-foreground tracking-[0.01em]">
                  {items.length === 1 ? "1 curso" : `${items.length} cursos`}
                </span>
              </GroupHeader>

              <GroupList>
                {items.map((course) => {
                  const metaParts = [
                    `${course.hours} h`,
                    course.lessonsCount > 0
                      ? `${course.lessonsCount} lecciones`
                      : null,
                    course.modality,
                    course.passingScore
                      ? `examen ${course.passingScore}/20`
                      : null,
                  ].filter(Boolean);

                  return (
                    <Link
                      key={course.id}
                      href={`/o/${orgSlug}/cursos/${course.slug}`}
                      className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                    >
                      {/* Miniatura */}
                      <div className="flex size-[56px] sm:h-[64px] sm:w-[96px] shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-inverse text-inverse-foreground">
                        <Play className="size-4" aria-hidden="true" />
                      </div>

                      {/* Contenido */}
                      <div className="flex flex-1 flex-col items-start gap-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[14px] font-medium leading-[1.3] text-foreground group-hover:underline">
                            {course.title}
                          </span>
                          {course.badge && (
                            <StatusBadge
                              label={course.badge}
                              tone={getBadgeTone(course.badge)}
                            />
                          )}
                        </div>

                        <p className="text-[12px] leading-[1.4] tracking-[0.01em] text-muted-foreground">
                          {metaParts.join(" · ")}
                        </p>

                        <div className="inline-flex items-center gap-1 text-[12px] leading-[1.4] tracking-[0.01em] text-success-foreground">
                          <ShieldCheck className="size-3 shrink-0" aria-hidden="true" />
                          <span>Certificado verificable</span>
                        </div>

                        {/* Precio visible debajo en mobile */}
                        <span className="sm:hidden font-mono text-[14px] font-medium text-foreground mt-0.5">
                          {formatPricePen(course.pricePen)}
                        </span>
                      </div>

                      {/* Precio en desktop */}
                      <span className="hidden sm:inline-block font-mono text-[14px] font-medium text-foreground whitespace-nowrap shrink-0">
                        {formatPricePen(course.pricePen)}
                      </span>

                      <ChevronRight
                        className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                  );
                })}
              </GroupList>
            </GroupCard>
          ))}
        </div>
      )}
    </div>
  );
}

"use client";

import { cn } from "@/lib/utils";
import { Bone, InlineBone, LoadingStatus, TextBone } from "@/components/ui/skeleton";
import { AuthView, BackLink, Checkbox } from "./components/auth-ui";

/**
 * Skeletons 1:1 del acceso (norma de CLAUDE.md). Si cambias la vista real, cambia aquí su skeleton en
 * el mismo commit.
 */

/** /elegir-espacio (ChooseSpaceView con dos espacios, el caso que llega a esta página). */
export function ChooseSpaceSkeleton() {
  return (
    <div inert aria-busy>
      <LoadingStatus />
      <AuthView
        top={<BackLink>Cambiar de cuenta</BackLink>}
        title="Hola."
        lead={
          <>
            Tienes <InlineBone w="2.2em" /> espacios en Avala. ¿A cuál quieres entrar?
          </>
        }
      >
        <div className="mt-8 grid gap-2.5">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="border-border bg-popover grid grid-cols-[44px_minmax(0,1fr)_16px] items-center gap-3.5 rounded-[var(--radius-lg)] border p-4"
            >
              <Bone
                className={cn("size-11", i === 0 ? "rounded-[var(--radius-md)]" : "rounded-full")}
              />
              <span className="min-w-0">
                <TextBone
                  className="text-[16px] font-medium tracking-[-0.01em]"
                  w={i ? "60%" : "45%"}
                />
                <TextBone className="mt-px text-[14px]" w={i ? "40%" : "55%"} />
              </span>
              <Bone className="size-4 rounded-full" />
            </div>
          ))}
        </div>
        <div className="mt-[18px]">
          <Checkbox checked={false} onChange={() => {}}>
            Recordar mi elección en este dispositivo
          </Checkbox>
        </div>
      </AuthView>
    </div>
  );
}

/** Aviso del curso (ReturnBanner) mientras se busca el curso de «Matricularme». */
export function ReturnBannerSkeleton() {
  return (
    <div className="bg-muted mb-7 grid grid-cols-[40px_minmax(0,1fr)] items-center gap-3 rounded-[var(--radius-lg)] px-3.5 py-3 text-[14px]">
      <Bone className="size-10 rounded-[10px]" />
      <span>
        <TextBone className="font-medium" w="70%" />
        <TextBone w="90%" />
      </span>
    </div>
  );
}

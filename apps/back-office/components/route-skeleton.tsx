"use client";

import { Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { AulaSidebar } from "@/features/aula/components/aula-sidebar";
import { AulaFrame } from "@/features/aula/components/aula-frame";
import {
  AulaCoursesSkeleton,
  AulaHelpSkeleton,
  AulaHomeSkeleton,
  CalendarSkeleton,
  CertificatesSkeleton,
  CourseContentSkeleton,
  CourseHeaderSkeleton,
  EvaluationsSkeleton,
  GradesSkeleton,
  LiveSkeleton,
  SessionSkeleton,
  TasksSkeleton,
} from "@/features/aula/skeletons";
import { PanelFrame } from "@/features/teacher-panel/components/panel-frame";
import { PanelSidebar } from "@/features/teacher-panel/components/panel-sidebar";
import { usePanelHints, type PanelHints } from "@/features/teacher-panel/components/panel-role";
import {
  AlumnosSkeleton,
  CalificarSkeleton,
  ContenidoSkeleton,
  CursosSkeleton,
  GruposSkeleton,
  InformacionSkeleton,
  PanelCourseHeaderSkeleton,
  PanelEvaluationsSkeleton,
  PanelHelpSkeleton,
  OrgPendientesSkeleton,
  PagosSkeleton,
  CertificadosSkeleton,
  CertificadoSkeleton,
  EdicionSkeleton,
  ConfiguracionSkeleton,
  EquipoSkeleton,
  PendientesSkeleton,
  RecursoSkeleton,
} from "@/features/teacher-panel/skeletons";
import { AuthShell } from "@/features/access/components/auth-shell";
import { LoginFlow } from "@/features/access/components/login-flow";
import { RegisterArt, RegisterFlow } from "@/features/access/components/register-flow";
import { RecoverFlow, ResetFlowSkeleton } from "@/features/access/components/recover-flow";
import { AcceptInvitationClient } from "@/features/access/components/accept-invitation-client";
import { ChooseSpaceSkeleton, ReturnBannerSkeleton } from "@/features/access/skeletons";
import { isCourseReturn } from "@/features/access/return-match";

/**
 * Qué layouts ya están en pantalla encima del boundary (`loading.tsx`) que pinta este skeleton:
 * - root:   ninguno (carga completa, o se cambia de sección): se dibuja el marco con su barra lateral.
 * - frame:  el marco del aula o del panel ya está; se dibuja la página (y la cabecera de curso si toca).
 * - course: la cabecera del curso (layout de [slug]) ya está; solo la pestaña.
 */
export type SkeletonLevel = "root" | "frame" | "course";

export interface AuthHints {
  devHint: boolean;
  dniHint: boolean;
}

/**
 * Skeleton 1:1 de la ruta que se está cargando (norma de CLAUDE.md). Lo usan todos los `loading.tsx`:
 * en la carga completa y al navegar, `usePathname` ya da la ruta de destino.
 *
 * Al agregar una página con datos: su skeleton va en el `skeletons.tsx` de su feature y se registra aquí.
 */
type SkeletonProps = { level: SkeletonLevel; hints: AuthHints };
const NO_PARAMS = new URLSearchParams();

export function RouteSkeleton(props: SkeletonProps) {
  // `useSearchParams` exige un límite de Suspense para prerenderizar las rutas estáticas: mientras
  // no hay parámetros, el mismo skeleton sale sin ellos.
  return (
    <Suspense fallback={<SkeletonFor {...props} sp={NO_PARAMS} />}>
      <SkeletonWithParams {...props} />
    </Suspense>
  );
}

function SkeletonWithParams(props: SkeletonProps) {
  const sp = useSearchParams();
  return <SkeletonFor {...props} sp={sp} />;
}

function SkeletonFor({ level, hints, sp }: SkeletonProps & { sp: Pick<URLSearchParams, "get"> }) {
  const pathname = usePathname();
  const param = (k: string) => sp.get(k);
  const seg = pathname.split("/").filter(Boolean);
  const panelHints = usePanelHints();

  /* ---------------------------------- Acceso ---------------------------------- */
  if (seg[0] === "ingresar") {
    const from = param("from");
    return (
      <AuthShell>
        {isCourseReturn(from) && <ReturnBannerSkeleton />}
        <LoginFlow from={from} initialEmail={param("correo") ?? ""} devHint={hints.devHint} />
      </AuthShell>
    );
  }
  if (seg[0] === "registrate") {
    const from = param("from");
    return (
      <AuthShell art={<RegisterArt />}>
        {isCourseReturn(from) && <ReturnBannerSkeleton />}
        <RegisterFlow from={from} devHint={hints.devHint} dniHint={hints.dniHint} />
      </AuthShell>
    );
  }
  if (seg[0] === "recuperar") {
    return (
      <AuthShell>
        {seg[1] ? <ResetFlowSkeleton /> : <RecoverFlow initialEmail={param("correo") ?? ""} />}
      </AuthShell>
    );
  }
  if (seg[0] === "elegir-espacio") {
    return (
      <AuthShell>
        <ChooseSpaceSkeleton />
      </AuthShell>
    );
  }
  if (seg[0] === "invitacion") {
    return (
      <div className="bg-background flex min-h-screen flex-1 flex-col p-2 sm:p-4">
        <div className="border-border bg-card flex flex-1 flex-col items-center justify-center rounded-[var(--radius-lg)] border px-5 py-10">
          <AcceptInvitationClient invitation={{ status: "LOADING" }} />
        </div>
      </div>
    );
  }

  /* --------------------------------- Aula del alumno --------------------------------- */
  if (seg[0] === "aula") {
    const page = aulaPage(seg, level);
    if (!page) return null;
    return level === "root" ? (
      <AulaFrame sidebar={<AulaSidebar shell={null} />}>{page}</AulaFrame>
    ) : (
      page
    );
  }

  /* ---------------------------------- Panel docente ---------------------------------- */
  if (seg[0] === "panel") {
    const page = panelPage(seg, level, param, panelHints);
    if (!page) return null;
    return level === "root" ? (
      <PanelFrame sidebar={<PanelSidebar data={null} />}>{page}</PanelFrame>
    ) : (
      page
    );
  }

  // Vistas legacy del equipo (/aula/perfil, /cuenta/*, /panel/vista-alumno…): sin skeleton aún.
  return null;
}

function aulaPage(seg: string[], level: SkeletonLevel) {
  const [, section, slug, tab] = seg;
  switch (section) {
    case undefined:
      return <AulaHomeSkeleton />;
    case "calendario":
      return <CalendarSkeleton />;
    case "tareas":
      return <TasksSkeleton />;
    case "certificados":
      return <CertificatesSkeleton />;
    case "ayuda":
      return <AulaHelpSkeleton />;
    case "cursos": {
      if (!slug) return <AulaCoursesSkeleton />;
      // Plan 006: la sesión tiene su propia cabecera (sin la del curso ni sus pestañas).
      if (tab === "sesion") return <SessionSkeleton slug={slug} />;
      const body =
        tab === undefined ? (
          <CourseContentSkeleton />
        ) : tab === "en-vivo" ? (
          <LiveSkeleton />
        ) : tab === "evaluaciones" ? (
          <EvaluationsSkeleton />
        ) : tab === "notas" ? (
          <GradesSkeleton />
        ) : null;
      if (!body) return null;
      return level === "course" ? (
        body
      ) : (
        <CourseHeaderSkeleton slug={slug}>{body}</CourseHeaderSkeleton>
      );
    }
    default:
      return null;
  }
}

function panelPage(
  seg: string[],
  level: SkeletonLevel,
  param: (k: string) => string | null,
  hints: PanelHints | null,
) {
  const [, section, slug, tab, sub] = seg;
  switch (section) {
    case undefined:
      return hints?.role === "org" ? (
        <OrgPendientesSkeleton payments={hints.payments} toGrade={hints.toGrade} />
      ) : (
        <PendientesSkeleton toGrade={hints?.toGrade} />
      );
    case "equipo":
      return <EquipoSkeleton vista={param("vista")} hints={hints?.team} />;
    case "configuracion":
      return (
        <ConfiguracionSkeleton
          seccion={param("seccion")}
          hints={
            hints
              ? { isOwner: hints.isOwner, signers: hints.signers, accentColor: hints.accentColor }
              : undefined
          }
        />
      );
    case "certificados":
      return <CertificadosSkeleton estado={param("estado")} counts={hints?.certificates} />;
    case "pagos":
      return (
        <PagosSkeleton
          estado={param("estado")}
          payments={hints?.payments}
          reservations={hints?.reservations}
        />
      );
    case "alumnos":
      return <AlumnosSkeleton vista={param("vista")} q={param("q")} pagina={param("pagina")} />;
    case "calificar":
      return <CalificarSkeleton />;
    case "ayuda":
      return <PanelHelpSkeleton vista={param("vista")} />;
    case "cursos": {
      if (!slug)
        return (
          <CursosSkeleton estado={param("estado")} org={hints?.role === "org" ? hints : null} />
        );
      // P3r · /panel/cursos/[slug]/recursos/[id]: página propia, sin la cabecera de la ficha.
      if (tab === "recursos") return <RecursoSkeleton slug={slug} />;
      // /panel/cursos/[slug] redirige a Contenido.
      const body =
        tab === undefined || tab === "contenido" ? (
          <ContenidoSkeleton slug={slug} />
        ) : tab === "informacion" ? (
          <InformacionSkeleton slug={slug} />
        ) : tab === "evaluaciones" ? (
          <PanelEvaluationsSkeleton slug={slug} />
        ) : tab === "certificado" ? (
          <CertificadoSkeleton slug={slug} />
        ) : tab === "grupos" ? (
          sub ? (
            <EdicionSkeleton slug={slug} isNew={sub === "nueva"} />
          ) : (
            <GruposSkeleton slug={slug} />
          )
        ) : null;
      if (!body) return null;
      return level === "course" ? (
        body
      ) : (
        <PanelCourseHeaderSkeleton slug={slug}>{body}</PanelCourseHeaderSkeleton>
      );
    }
    default:
      return null;
  }
}

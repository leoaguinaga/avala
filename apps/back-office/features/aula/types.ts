import type { SessionCore } from "@/lib/aula-sessions";
import type {
  AssessmentKind,
  AssessmentState,
  BlockState,
  CertificateProgress,
} from "@/lib/aula-rules";
import type { LiveState, ResourceKind } from "@/lib/resource-links";
import type { RichDoc } from "@/lib/rich-doc";

/** Tipos del aula del alumno (plan 005). Las fechas viajan como ISO. */

export interface OrgBrand {
  name: string;
  slug: string;
  initials: string;
  accentColor: string;
  logoUrl: string | null;
}

export interface AulaShell {
  user: { name: string; firstName: string; email: string; initials: string };
  courses: { slug: string; title: string; org: OrgBrand }[];
  /** Tareas por entregar con el bloque abierto (contador de la barra). */
  tasksDue: number;
  canSwitchSpace: boolean;
}

export type CourseCardState = "in_progress" | "not_started" | "finished" | "pending" | "observed";

export interface CourseCard {
  slug: string;
  title: string;
  org: OrgBrand;
  groupName: string | null;
  scheduleLabel: string | null;
  /** «semana 2 de 6» · «empieza el 10 ene» · «terminó» */
  where: string;
  state: CourseCardState;
  progress: { reviewed: number; total: number; percent: number };
  /** Siguiente recurso sin revisar en un bloque abierto. */
  next: { title: string; blockTitle: string } | null;
  /** Matrícula pendiente u observada: enlace al estado en el sitio público. */
  enrollmentHref: string | null;
  observedReason: string | null;
  reservedUntil: string | null;
  hasCertificate: boolean;
}

export interface AulaAttachment {
  id: string;
  title: string;
  url: string;
  provider: string | null;
}

export interface AulaReviewQuestion {
  id: string;
  kind: "SINGLE" | "TRUE_FALSE";
  prompt: string;
  options: string[];
  correct: number;
  explanation: string | null;
}

export interface AulaResource {
  id: string;
  title: string;
  kind: ResourceKind;
  description: string | null;
  /** Descripción enriquecida del docente (P3r). */
  body: RichDoc | null;
  /** Material adjunto: más enlaces (PDF, diapositivas…). */
  attachments: AulaAttachment[];
  /** Preguntas de repaso: no cuentan para la nota; la respuesta correcta viaja al navegador. */
  questions: AulaReviewQuestion[];
  url: string | null;
  startsAt: string | null;
  durationMin: number;
  reviewed: boolean;
  provider: string | null;
  /** URL incrustable (reproductor del proveedor) o null si abre en pestaña nueva. */
  embed: string | null;
  /** Drive o Docs: puede ser privado; mostramos «Avisar al docente». */
  mayBePrivate: boolean;
}

export interface AulaSubmission {
  contentUrlOrText: string;
  score: number | null;
  feedback: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  submittedAt: string;
  gradedAt: string | null;
}

export interface AulaAssessment {
  id: string;
  title: string;
  description: string | null;
  kind: AssessmentKind;
  required: boolean;
  passingScore: number;
  blockId: string | null;
  blockTitle: string | null;
  dueAt: string | null;
  state: AssessmentState;
  canSubmit: boolean;
  submission: AulaSubmission | null;
}

export interface AulaBlock {
  id: string;
  index: number;
  title: string;
  opensAt: string | null;
  closesAt: string | null;
  state: BlockState;
  resources: AulaResource[];
  assessments: AulaAssessment[];
}

/** Plan 006 · Una sesión del curso = una página del aula (`/aula/cursos/[slug]/sesion/[n]`). */
export interface AulaSession extends SessionCore {
  state: BlockState;
}

export interface AulaLive {
  id: string;
  title: string;
  blockTitle: string;
  startsAt: string | null;
  durationMin: number;
  url: string | null;
  provider: string | null;
  state: LiveState;
}

export interface AulaCourse {
  slug: string;
  title: string;
  summary: string;
  org: OrgBrand;
  instructorName: string;
  group: {
    name: string;
    scheduleLabel: string | null;
    startsAt: string;
    endsAt: string | null;
  } | null;
  blockNoun: { one: string; many: string };
  enrollmentId: string;
  enrollmentStatus: "ACTIVE" | "COMPLETED";
  where: string;
  progress: { reviewed: number; total: number; percent: number };
  blocks: AulaBlock[];
  sessions: AulaSession[];
  assessments: AulaAssessment[];
  lives: AulaLive[];
  /** Sala fija del curso (si el docente la configuró). */
  roomUrl: string | null;
  certificate: CertificateProgress;
  issuedCertificate: { code: string; status: string } | null;
}

export type AulaAccess =
  | { kind: "granted"; course: AulaCourse }
  | {
      kind: "pending";
      title: string;
      org: OrgBrand;
      status: "PENDING" | "OBSERVED";
      observedReason: string | null;
      reservedUntil: string | null;
      enrollmentHref: string | null;
    }
  | { kind: "not-enrolled"; title: string; org: OrgBrand; courseHref: string };

export interface TaskRow extends AulaAssessment {
  courseSlug: string;
  courseTitle: string;
  org: OrgBrand;
}

export type AgendaKind = "live" | "due" | "block";

export interface AgendaItem {
  id: string;
  kind: AgendaKind;
  at: string;
  title: string;
  courseSlug: string;
  courseTitle: string;
  org: OrgBrand;
  detail: string;
  href: string;
  url?: string | null;
  liveState?: LiveState;
}

export interface HomeData {
  firstName: string;
  continue: CourseCard | null;
  lives: AgendaItem[];
  due: TaskRow[];
  pending: CourseCard[];
  courseCount: number;
}

export interface StudentCertificate {
  code: string;
  status: "VALID" | "EXPIRED" | "REVOKED" | "OBSERVED";
  issuedAt: string;
  expiresAt: string | null;
  revocationReason: string | null;
  courseTitle: string;
  courseSlug: string;
  hours: number;
  grade: number | null;
  org: OrgBrand;
  verifyUrl: string;
  pdfUrl: string;
}

export interface CertificatesData {
  issued: StudentCertificate[];
  /** Cursos con la regla cumplida y el certificado aún no emitido por la organización. */
  waiting: { slug: string; title: string; org: OrgBrand }[];
  /** Cursos en curso con lo que falta. */
  inProgress: { slug: string; title: string; org: OrgBrand; missing: string[] }[];
}

export type QuestionTopic = "CONTENT" | "PAYMENT" | "CERTIFICATE" | "OTHER";

export interface MyQuestion {
  id: string;
  subject: string;
  message: string;
  category: QuestionTopic;
  courseTitle: string | null;
  orgName: string | null;
  createdAt: string;
  answer: string | null;
  answeredAt: string | null;
  status: "open" | "answered" | "closed";
}

export interface HelpData {
  questions: MyQuestion[];
  courses: { slug: string; title: string; orgName: string }[];
}

export interface AccountData {
  name: string;
  email: string;
  phone: string | null;
  documentType: string | null;
  documentMasked: string | null;
  dniVerified: boolean;
  notifyEmail: boolean;
  notifyWhatsapp: boolean;
  createdAt: string;
}

export interface AccountSession {
  id: string;
  current: boolean;
  device: string;
  ip: string | null;
  lastActive: string;
}

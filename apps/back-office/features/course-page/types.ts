/** Tipos de la página pública de curso (compartidos entre servidor y cliente). */

export interface CoursePageGroup {
  id: string;
  name: string;
  startsAt: string;
  endsAt: string | null;
  scheduleLabel: string | null;
  location: string | null;
  modality: string;
  pricePen: number | null;
  /** null = sin límite de cupos */
  seatsLeft: number | null;
  open: boolean;
}

export type CoursePageLessonKind = "VIDEO" | "DOCUMENT" | "LINK" | "LIVE" | "RECORDING";

export interface CoursePageData {
  org: {
    slug: string;
    name: string;
    initials: string;
    color: string;
    tagline: string | null;
    ruc: string | null;
    city: string | null;
    logoUrl: string | null;
    phone: string | null;
    email: string | null;
    payment: {
      yape: { number: string; holder: string } | null;
      plin: { number: string; holder: string } | null;
      bank: { name: string; account: string; cci: string | null; holder: string } | null;
    };
  };
  course: {
    id: string;
    slug: string;
    title: string;
    summary: string;
    category: string;
    level: string;
    hours: number;
    modality: string;
    pricePen: number | null;
    passingScore: number | null;
    liveCount: number;
    lessonsCount: number;
    instructor: { name: string; initials: string; about: string | null };
    modules: {
      id: string;
      title: string;
      lessons: { id: string; title: string; kind: CoursePageLessonKind; durationMin: number }[];
    }[];
  };
  groups: CoursePageGroup[];
  signers: { name: string; role: string }[];
}

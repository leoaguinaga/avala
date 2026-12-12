import { z } from "zod";
import { orgBadge, slug } from "./common";

/** GET /api/v1/public/courses?org=<slug> */
export const listCoursesQuery = z.object({
  org: slug.optional(),
});
export type ListCoursesQuery = z.infer<typeof listCoursesQuery>;

export const publicCourseCard = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  category: z.string(),
  hours: z.number(),
  modality: z.string(),
  pricePen: z.number().nullable(),
  tag: z.enum(["new", "few"]).nullable(),
  seatsLeft: z.number().int().nullable(),
  nextStart: z.string().nullable(),
  enrollmentOpen: z.boolean(),
  org: orgBadge,
});
export type PublicCourseCard = z.infer<typeof publicCourseCard>;

export const listCoursesResponse = z.object({
  courses: z.array(publicCourseCard),
});
export type ListCoursesResponse = z.infer<typeof listCoursesResponse>;

/** GET /api/v1/public/orgs/:org/courses/:course */
export const coursePageLessonKind = z.enum(["VIDEO", "DOCUMENT", "LINK", "LIVE", "RECORDING"]);

const paymentAccount = z.object({ number: z.string(), holder: z.string() });

export const coursePageGroup = z.object({
  id: z.string(),
  name: z.string(),
  startsAt: z.string(),
  endsAt: z.string().nullable(),
  scheduleLabel: z.string().nullable(),
  location: z.string().nullable(),
  modality: z.string(),
  pricePen: z.number().nullable(),
  seatsLeft: z.number().int().nullable(),
  open: z.boolean(),
});

export const coursePageResponse = z.object({
  org: z.object({
    slug: z.string(),
    name: z.string(),
    initials: z.string(),
    color: z.string(),
    tagline: z.string().nullable(),
    ruc: z.string().nullable(),
    city: z.string().nullable(),
    logoUrl: z.string().nullable(),
    phone: z.string().nullable(),
    email: z.string().nullable(),
    payment: z.object({
      yape: paymentAccount.nullable(),
      plin: paymentAccount.nullable(),
      bank: z
        .object({
          name: z.string(),
          account: z.string(),
          cci: z.string().nullable(),
          holder: z.string(),
        })
        .nullable(),
    }),
  }),
  course: z.object({
    id: z.string(),
    slug: z.string(),
    title: z.string(),
    summary: z.string(),
    category: z.string(),
    level: z.string(),
    hours: z.number(),
    modality: z.string(),
    pricePen: z.number().nullable(),
    passingScore: z.number().nullable(),
    liveCount: z.number().int(),
    lessonsCount: z.number().int(),
    instructor: z.object({
      name: z.string(),
      initials: z.string(),
      about: z.string().nullable(),
    }),
    modules: z.array(
      z.object({
        id: z.string(),
        title: z.string(),
        lessons: z.array(
          z.object({
            id: z.string(),
            title: z.string(),
            kind: coursePageLessonKind,
            durationMin: z.number(),
          }),
        ),
      }),
    ),
  }),
  groups: z.array(coursePageGroup),
  signers: z.array(z.object({ name: z.string(), role: z.string() })),
});
export type CoursePageResponse = z.infer<typeof coursePageResponse>;

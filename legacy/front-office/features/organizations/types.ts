export interface PublicOrgCourseItem {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: string;
  level: string;
  hours: number;
  lessonsCount: number;
  passingScore: number | null;
  pricePen: number | null;
  modality: string;
  badge: string | null;
  coverUrl: string | null;
}

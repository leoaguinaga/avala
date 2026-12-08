export interface PublicProfileSettingsDto {
  name: string;
  slug: string;
  slugChangedRecently: boolean;
  daysUntilNextSlugChange: number;
  headline: string;
  city: string;
  publicEnabled: boolean;
  publicConsentAt: string | null;
  publicShowGrades: boolean;
  publicShowCity: boolean;
  publicIndexable: boolean;
  certificates: {
    id: string;
    code: string;
    courseTitle: string;
    organizationName: string;
    shownOnProfile: boolean;
    isExpired: boolean;
  }[];
}

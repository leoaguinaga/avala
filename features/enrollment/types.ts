export type PaymentMethodType = "YAPE" | "PLIN" | "TRANSFER";

export type EnrollmentCheckoutStage =
  | "PAYMENT_PENDING"
  | "UNDER_REVIEW"
  | "OBSERVED"
  | "ENABLED";

export interface EnrollmentCheckoutDto {
  enrollmentId: string;
  accessToken: string;
  stage: EnrollmentCheckoutStage;
  status: "PENDING" | "OBSERVED" | "ACTIVE" | "COMPLETED";
  course: {
    id: string;
    slug: string;
    title: string;
    hours: number;
    level: string;
    pricePen: number | null;
  };
  organization: {
    id: string;
    slug: string;
    name: string;
    accentColor: string;
    initials: string | null;
    logoUrl: string | null;
    contactEmail: string | null;
    contactPhone: string | null;
    yapeNumber: string | null;
    yapeHolder: string | null;
    plinNumber: string | null;
    bankName: string | null;
    bankAccount: string | null;
    bankCci: string | null;
  };
  student: {
    firstName: string;
    fullName: string;
    email: string;
    emailMasked: string;
    documentMasked: string;
  };
  payment: {
    method: PaymentMethodType | null;
    operationCode: string | null;
    receiptUrl: string | null;
    submittedAtIso: string | null;
    amountReceivedPen: number | null;
    observedReason: string | null;
    reservedUntilIso: string | null;
    activatedAtIso: string | null;
    receiptNumber: string | null;
    paymentReference: string;
  };
  whatsappUrl: string;
}

export interface RequestEnrollmentV2Result {
  accessToken: string;
  enrollmentId: string;
  status: "PENDING" | "OBSERVED" | "ACTIVE" | "COMPLETED";
  reservedUntilIso: string;
}

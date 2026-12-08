import { Metadata } from "next";
import { getInvitationByToken } from "@/server/services/access.service";
import { AcceptInvitationClient } from "@/features/access/components/accept-invitation-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Activar invitación",
  robots: { index: false, follow: false },
};

export default async function InvitacionPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const invitation = await getInvitationByToken(decodeURIComponent(token));

  return (
    <div className="flex min-h-screen flex-1 flex-col bg-background p-2 sm:p-4">
      <div className="flex flex-1 flex-col items-center justify-center rounded-[var(--radius-lg)] border border-border bg-card px-5 py-10">
        <AcceptInvitationClient invitation={invitation} />
      </div>
    </div>
  );
}

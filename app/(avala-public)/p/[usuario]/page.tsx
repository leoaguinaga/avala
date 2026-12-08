import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import "../../_styles/perfil.css";
import { PublicPage } from "@/components/avala/site/public-page";
import { ProfileView } from "@/features/public-profile/components/profile-view";
import { getProfilePageData } from "@/server/services/profile-page.service";
import { getSession } from "@/server/auth";
import { publicBaseUrl } from "@/server/certificate-qr";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ usuario: string }>;
}

const load = cache(async (slug: string) => {
  const session = await getSession().catch(() => null);
  return getProfilePageData(decodeURIComponent(slug), session?.user?.id ?? null);
});

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { usuario } = await params;
  const data = await load(usuario);
  if (!data || !data.publicEnabled) {
    return { title: "Perfil no disponible", robots: { index: false, follow: false } };
  }
  return {
    title: `${data.name} · Certificados verificados`,
    description: `${data.cards.length} certificados vigentes de ${data.name}, cada uno verificable con su código.`,
    alternates: { canonical: `/p/${data.slug}` },
    robots: data.indexable ? undefined : { index: false, follow: true },
  };
}

export default async function PublicProfilePage({ params }: PageProps) {
  const { usuario } = await params;
  const data = await load(usuario);

  if (!data) {
    return (
      <PublicPage page="perfil" className="priv">
        <main>
          <section className="private wrap" aria-labelledby="h-priv">
            <div className="lk" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <rect x="5" y="11" width="14" height="10" rx="2.5" />
                <path d="M8 11V8a4 4 0 0 1 8 0v3" />
              </svg>
            </div>
            <h1 id="h-priv">Este perfil no es público.</h1>
            <p>Su dueño o dueña decidió no mostrarlo. Si te pasaron un certificado, puedes comprobarlo igual con su código.</p>
            <Link className="btn btn-primary" href="/v">
              Verificar un certificado
            </Link>
          </section>
        </main>
      </PublicPage>
    );
  }

  return (
    <PublicPage page="perfil" className={data.isOwner ? "mine" : undefined}>
      <ProfileView data={data} url={`${publicBaseUrl()}/p/${data.slug}`} />
    </PublicPage>
  );
}

import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { cache } from "react";
import { headers } from "next/headers";
import { db } from "./db";
import { env } from "@/lib/env";

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: prismaAdapter(db, {
    provider: "postgresql",
  }),
  emailAndPassword: {
    enabled: true,
  },
  // El sitio público (Astro) lee esta misma sesión desde su servidor (Fase 6). En producción la cookie
  // vive en el dominio padre (AUTH_COOKIE_DOMAIN=.avala.pe) para que avala.pe la reciba; en local,
  // ambos corren en localhost y las cookies no distinguen puertos.
  trustedOrigins: process.env.NEXT_PUBLIC_SITE_URL ? [process.env.NEXT_PUBLIC_SITE_URL] : [],
  advanced: process.env.AUTH_COOKIE_DOMAIN
    ? { crossSubDomainCookies: { enabled: true, domain: process.env.AUTH_COOKIE_DOMAIN } }
    : undefined,
  // Sin campo de rol: el permiso sale de OrganizationMember.role (plan 004 §1), así el registro
  // público no tiene ningún campo con el que pedir permisos.
  user: {
    additionalFields: {
      documentType: {
        type: "string",
        required: false,
      },
      documentNumber: {
        type: "string",
        required: false,
      },
      institution: {
        type: "string",
        required: false,
      },
      avatarUrl: {
        type: "string",
        required: false,
      },
    },
  },
});

/**
 * Sesión de la petición. Memoizada por render (layouts, páginas y loaders la piden varias veces): una
 * sola lectura de sesión + usuario por petición. En acciones de servidor `cache` no memoiza, así que
 * cada acción vuelve a leerla, que es lo correcto.
 */
export const getSession = cache(async () => {
  const reqHeaders = await headers();
  return await auth.api.getSession({
    headers: reqHeaders,
  });
});

"use server";

import { actionErrorMessage } from "@/server/log";
import { revalidatePath } from "next/cache";
import { getSession } from "@/server/auth";
import {
  checkPublicSlugAvailability,
  toggleCertificateOnProfile,
  updatePublicProfileDetails,
  updatePublicProfileSlug,
  updatePublicProfileVisibility,
} from "@/server/services/public-profile.service";

export async function togglePublicVisibilityAction(
  field: "publicEnabled" | "publicShowGrades" | "publicShowCity" | "publicIndexable",
  value: boolean,
) {
  try {
    const session = await getSession();
    if (!session) {
      return { success: false, error: "Debes iniciar sesión" };
    }

    const updated = await updatePublicProfileVisibility(session, field, value);

    revalidatePath("/cuenta/perfil-publico");
    if (updated.publicSlug) {
      revalidatePath(`/p/${updated.publicSlug}`);
    }

    return { success: true, data: updated };
  } catch (err: unknown) {
    return {
      success: false,
      error: actionErrorMessage("perfil", err, "No se pudo guardar el ajuste"),
    };
  }
}

export async function updatePublicDetailsAction(input: { headline: string; city: string }) {
  try {
    const session = await getSession();
    if (!session) {
      return { success: false, error: "Debes iniciar sesión" };
    }

    const updated = await updatePublicProfileDetails(session, input);

    revalidatePath("/cuenta/perfil-publico");
    if (updated.publicSlug) {
      revalidatePath(`/p/${updated.publicSlug}`);
    }

    return { success: true, data: updated };
  } catch (err: unknown) {
    return {
      success: false,
      error: actionErrorMessage("perfil", err, "No se pudieron guardar los datos"),
    };
  }
}

export async function checkSlugAvailabilityAction(slug: string) {
  try {
    const session = await getSession();
    if (!session) {
      return {
        valid: false,
        available: false,
        normalized: slug,
        reason: "Sesión expirada",
      };
    }
    return await checkPublicSlugAvailability(session, slug);
  } catch {
    return {
      valid: false,
      available: false,
      normalized: slug,
      reason: "Error al verificar disponibilidad",
    };
  }
}

export async function updatePublicSlugAction(slug: string) {
  try {
    const session = await getSession();
    if (!session) {
      return { success: false, error: "Debes iniciar sesión" };
    }

    const res = await updatePublicProfileSlug(session, slug);
    revalidatePath("/cuenta/perfil-publico");
    revalidatePath(`/p/${res.slug}`);

    return { success: true, slug: res.slug };
  } catch (err: unknown) {
    return {
      success: false,
      error: actionErrorMessage("perfil", err, "No se pudo actualizar el enlace"),
    };
  }
}

export async function toggleCertificateVisibilityAction(
  certificateId: string,
  shownOnProfile: boolean,
  publicSlug: string,
) {
  try {
    const session = await getSession();
    if (!session) {
      return { success: false, error: "Debes iniciar sesión" };
    }

    const updated = await toggleCertificateOnProfile(session, certificateId, shownOnProfile);

    revalidatePath("/cuenta/perfil-publico");
    if (publicSlug) {
      revalidatePath(`/p/${publicSlug}`);
    }

    return { success: true, data: updated };
  } catch (err: unknown) {
    return {
      success: false,
      error: actionErrorMessage(
        "perfil",
        err,
        "No se pudo actualizar la visibilidad del certificado",
      ),
    };
  }
}

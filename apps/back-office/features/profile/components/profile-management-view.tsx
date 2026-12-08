"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  User,
  Mail,
  Building,
  KeyRound,
  CheckCircle2,
  Lock,
  Save,
  UploadCloud,
  Shield,
  Calendar,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import { UserProfileData } from "../types";
import { updateProfileServerAction, changePasswordServerAction } from "../actions";
import { uploadFileToR2 } from "@/lib/upload";

interface ProfileManagementViewProps {
  initialProfile: UserProfileData;
}

export function ProfileManagementView({ initialProfile }: ProfileManagementViewProps) {
  const [profile, setProfile] = useState<UserProfileData>(initialProfile);
  const [name, setName] = useState(initialProfile.name);
  const [institution, setInstitution] = useState(initialProfile.institution);
  const [avatarUrl, setAvatarUrl] = useState(initialProfile.avatarUrl);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  // Password change state
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  // Guardar datos básicos
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await updateProfileServerAction({
        name,
        institution,
        avatarUrl,
      });

      if (!res.success || !res.profile) {
        toast.error(res.error || "No se pudo actualizar el perfil.");
        return;
      }

      setProfile(res.profile);
      toast.success("Perfil actualizado con éxito.");
    } catch {
      toast.error("Ocurrió un error inesperado al guardar los cambios.");
    } finally {
      setIsSaving(false);
    }
  };

  // Subida de avatar con R2 presigned URL (AC-20)
  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    toast.info("Validando y transmitiendo imagen a almacenamiento seguro...");

    try {
      const { publicUrl } = await uploadFileToR2({
        type: "avatar",
        file,
      });

      setAvatarUrl(publicUrl);

      // Auto guardar avatar actualizado en el perfil
      const res = await updateProfileServerAction({
        name,
        institution,
        avatarUrl: publicUrl,
      });

      if (res.success && res.profile) {
        setProfile(res.profile);
        toast.success("Foto de perfil actualizada.");
      }
    } catch (err: unknown) {
      const error = err as Error;
      toast.error(error.message || "Error al subir la imagen.");
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  };

  // Cambiar contraseña
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error("La nueva contraseña y la confirmación no coinciden.");
      return;
    }

    if (newPassword.length < 8) {
      toast.error("La nueva contraseña debe tener al menos 8 caracteres.");
      return;
    }

    setIsChangingPassword(true);
    try {
      const res = await changePasswordServerAction({
        currentPassword,
        newPassword,
      });

      if (!res.success) {
        toast.error(res.error || "No se pudo cambiar la contraseña.");
        return;
      }

      toast.success(res.message || "Contraseña cambiada exitosamente.");
      setShowPasswordModal(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch {
      toast.error("Error al actualizar la contraseña.");
    } finally {
      setIsChangingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-stone-200/80 pb-4">
        <div className="flex items-center gap-2">
          <User className="h-6 w-6 text-[#FD761A]" />
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0D1C2F] sm:text-3xl">
            Mi Perfil
          </h1>
        </div>
        <p className="mt-1 text-xs text-[#45474C] sm:text-sm">
          Identificación oficial, entidad laboral y seguridad de acceso bajo la Ley N° 29733 de
          Protección de Datos Personales.
        </p>
      </div>

      {/* Main Profile Form */}
      <form onSubmit={handleSaveProfile} className="space-y-6">
        <div className="shadow-xs space-y-6 rounded-2xl border border-stone-200/80 bg-white p-6 sm:p-8">
          {/* Avatar and Role Banner */}
          <div className="flex flex-col justify-between gap-4 border-b border-stone-100 pb-6 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <div className="shadow-xs relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-orange-500/30 bg-stone-100">
                <Image
                  src={avatarUrl}
                  alt={profile.name}
                  fill
                  sizes="80px"
                  className="object-cover"
                />
                {isUploading && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  </div>
                )}
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-[#0D1C2F]">{profile.name}</h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      profile.role === "INSTRUCTOR"
                        ? "border border-purple-200 bg-purple-50 text-purple-700"
                        : "border border-orange-200 bg-orange-50 text-orange-700"
                    }`}
                  >
                    {profile.role === "INSTRUCTOR"
                      ? "Docente / Instructor"
                      : "Estudiante Acreditado"}
                  </span>
                </div>
                <p className="flex items-center gap-1.5 text-xs text-[#45474C]">
                  <Mail className="h-3.5 w-3.5 text-stone-400" />
                  {profile.email}
                </p>
                <p className="flex items-center gap-1.5 text-[11px] text-stone-400">
                  <Calendar className="h-3.5 w-3.5 text-stone-400" />
                  Miembro desde {new Date(profile.createdAt).toLocaleDateString("es-PE")}
                </p>
              </div>
            </div>

            {/* Avatar Upload Button */}
            <div>
              <label
                htmlFor="avatar-upload"
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-stone-200 bg-stone-100 px-3.5 py-2 text-xs font-bold text-[#0D1C2F] transition-colors hover:bg-stone-200"
              >
                <UploadCloud className="h-4 w-4 text-[#FD761A]" />
                <span>{isUploading ? "Subiendo..." : "Cambiar foto"}</span>
              </label>
              <input
                id="avatar-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                disabled={isUploading}
                onChange={handleAvatarChange}
              />
              <span className="mt-1 block text-[10px] text-stone-400">
                JPEG, PNG o WEBP, máx. 2 MB
              </span>
            </div>
          </div>

          {/* Form Fields */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#0D1C2F]">
                Nombres y Apellidos Oficiales
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-11 w-full rounded-xl border border-stone-200 bg-stone-50 pl-10 pr-3 text-xs font-semibold text-[#0D1C2F] transition-all focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FD761A]/30"
                  required
                />
              </div>
              <span className="block text-[10px] text-[#45474C]">
                Nombre que figurará en los certificados y diplomas emitidos.
              </span>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#0D1C2F]">
                Correo Electrónico Registrado
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="email"
                  value={profile.email}
                  readOnly
                  disabled
                  className="h-11 w-full cursor-not-allowed rounded-xl border border-stone-200 bg-stone-100 pl-10 pr-3 text-xs font-semibold text-stone-500"
                />
              </div>
              <span className="block text-[10px] text-stone-400">
                Identificador único de acceso y Better Auth.
              </span>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#0D1C2F]">
                Documento de Identidad Oficial ({profile.documentType})
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={profile.documentNumberMasked}
                  readOnly
                  disabled
                  className="h-11 w-full cursor-not-allowed rounded-xl border border-[#D5E3FD] bg-[#EFF4FF] pl-10 pr-3 font-mono text-xs font-bold text-stone-700"
                />
              </div>
              <span className="block text-[10px] text-stone-500">
                Enmascarado por confidencialidad (Ley N° 29733 de Protección de Datos Personales).
              </span>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#0D1C2F]">
                Empresa o Institución de Afiliación
              </label>
              <div className="relative">
                <Building className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  placeholder="Ej. Consorcio Minero, Escuela Técnica..."
                  className="h-11 w-full rounded-xl border border-stone-200 bg-stone-50 pl-10 pr-3 text-xs font-semibold text-[#0D1C2F] transition-all focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FD761A]/30"
                />
              </div>
              <span className="block text-[10px] text-[#45474C]">
                Referencia laboral o centro de capacitación técnica.
              </span>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={isSaving}
              className="shadow-xs inline-flex items-center gap-2 rounded-xl bg-[#FD761A] px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#E05E09] disabled:opacity-50 sm:text-sm"
            >
              <Save className="h-4 w-4" />
              <span>{isSaving ? "Guardando..." : "Guardar Cambios"}</span>
            </button>
          </div>
        </div>

        {/* Public Profile Settings Link Card */}
        <div className="bg-muted border-border flex flex-col justify-between gap-4 rounded-2xl border p-6 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <h3 className="text-foreground text-sm font-medium sm:text-base">
              Tu perfil público de certificaciones
            </h3>
            <p className="text-muted-foreground text-xs">
              Comparte un enlace verificable con tus certificados emitidos en Avala. Es opcional y
              tú decides qué se muestra.
            </p>
          </div>
          <Link
            href="/cuenta/perfil-publico"
            className="border-input bg-secondary text-secondary-foreground hover:bg-accent inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-[var(--radius-sm)] border px-4 text-xs font-medium transition-colors"
          >
            <span>Configurar perfil público</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Security & Password Card */}
        <div className="shadow-xs space-y-4 rounded-2xl border border-stone-200/80 bg-white p-6 sm:p-8">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-[#FD761A]" />
            <h3 className="text-sm font-bold text-[#0D1C2F] sm:text-base">
              Seguridad y Clave de Acceso
            </h3>
          </div>
          <p className="text-xs leading-relaxed text-[#45474C]">
            Tu cuenta está protegida mediante sesiones criptográficas seguras. Si sospechas de
            acceso no autorizado o deseas renovar tu clave, puedes cambiarla aquí.
          </p>
          <button
            type="button"
            onClick={() => setShowPasswordModal(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-100 px-4 py-2.5 text-xs font-bold text-[#0D1C2F] transition-colors hover:bg-stone-200"
          >
            <Shield className="h-4 w-4 text-stone-600" />
            <span>Actualizar contraseña</span>
          </button>
        </div>
      </form>

      {/* Password Change Modal */}
      {showPasswordModal && (
        <div className="backdrop-blur-xs fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="animate-in fade-in zoom-in-95 w-full max-w-md space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl duration-200">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <h3 className="text-base font-extrabold text-[#0D1C2F]">
                Cambiar Contraseña de Acceso
              </h3>
              <button
                type="button"
                onClick={() => setShowPasswordModal(false)}
                className="text-sm font-bold text-stone-400 hover:text-stone-600"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#0D1C2F]">Contraseña Actual</label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  placeholder="Tu clave actual"
                  className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-semibold text-[#0D1C2F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FD761A]/30"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#0D1C2F]">
                  Nueva Contraseña (mínimo 8 caracteres)
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={8}
                  placeholder="Mínimo 8 caracteres"
                  className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-semibold text-[#0D1C2F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FD761A]/30"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#0D1C2F]">
                  Confirmar Nueva Contraseña
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={8}
                  placeholder="Repite la nueva contraseña"
                  className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-semibold text-[#0D1C2F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FD761A]/30"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-stone-600 hover:bg-stone-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isChangingPassword}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FD761A] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#E05E09] disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{isChangingPassword ? "Actualizando..." : "Confirmar Cambio"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

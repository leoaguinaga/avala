import { cva, type VariantProps } from "class-variance-authority";

/** Botón píldora de los prototipos (`.btn`, `.btn-primary`, `.btn-ghost`, `.btn-sm`). */
export const button = cva(
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-full border font-medium leading-none whitespace-nowrap no-underline transition-[background-color,border-color,transform,opacity] duration-200 ease-smooth active:scale-[.98] disabled:cursor-default disabled:opacity-40 [&_svg]:size-4 [&_svg]:fill-none [&_svg]:stroke-current [&_svg]:stroke-[1.8] [&_svg]:[stroke-linecap:round] [&_svg]:[stroke-linejoin:round]",
  {
    variants: {
      variant: {
        primary: "border-transparent bg-ink text-white hover:bg-black",
        ghost: "border-line text-ink hover:border-ink",
        link: "h-auto border-0 p-0 text-link hover:underline",
        /** Sobre fondo oscuro (tarjeta de verificación rápida). */
        invert: "border-transparent bg-white text-ink hover:bg-line-2",
        /** Contorno sobre fondo oscuro (visor de certificados del perfil). */
        ghostDark: "border-[#48484a] text-white hover:border-white",
      },
      size: {
        md: "h-11 px-[22px] text-base",
        sm: "h-[34px] px-3.5 text-sm",
        lg: "h-[50px] px-6 text-base",
        xl: "h-[52px] px-6 text-[17px]",
        /** Junto a buscadores de 42 px (Filtros en /cursos). */
        field: "h-[42px] px-4 text-sm",
        /** Botón dentro del campo de código (CodeField). */
        code: "h-[52px] px-6 text-base max-[560px]:h-[46px] max-[560px]:px-[18px]",
        codeSm: "h-[46px] px-6 text-base max-[560px]:px-[18px]",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);
export type ButtonProps = VariantProps<typeof button>;

/** Contenedor de página (`.wrap`): 1200 px de ancho y márgenes fluidos. */
export const wrap = "mx-auto w-full max-w-page px-gutter";

/** Píldora de estado (`.badge`). */
export const badge = cva(
  "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[12.5px] font-medium whitespace-nowrap before:size-1.5 before:rounded-full before:bg-current before:content-['']",
  {
    variants: {
      tone: {
        ok: "bg-ok-bg text-ok",
        risk: "bg-risk-bg text-risk",
        warn: "bg-warn-bg text-warn",
        neutral: "bg-bg-2 text-ink-2",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

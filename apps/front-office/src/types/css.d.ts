import "react";

// Permite pasar variables CSS por `style` (única forma admitida: plan 003 · regla 3).
declare module "react" {
  interface CSSProperties {
    [key: `--${string}`]: string | number | undefined;
  }
}

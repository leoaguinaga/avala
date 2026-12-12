import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import betterTailwind from "eslint-plugin-better-tailwindcss";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["**/*.{ts,tsx}"],
    plugins: { "better-tailwindcss": betterTailwind },
    settings: { "better-tailwindcss": { entryPoint: "app/globals.css" } },
    rules: {
      // Clases desconocidas, en conflicto o concatenadas. El orden lo decide Prettier.
      ...betterTailwind.configs["correctness-error"].rules,
      "better-tailwindcss/no-duplicate-classes": "error",
      // Documento enriquecido (components/rich): sus estilos van en globals.css porque pintan el
      // HTML que genera Tiptap, que no lleva clases de Tailwind.
      "better-tailwindcss/no-unknown-classes": [
        "error",
        { ignore: ["^rich-(doc|editor)$", "^ProseMirror$", "^is-empty$"] },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "playwright-report/**",
    "test-results/**",
    "e2e/.auth/**",
  ]),
]);

export default eslintConfig;

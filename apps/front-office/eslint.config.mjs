import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";
import astro from "eslint-plugin-astro";
import betterTailwind from "eslint-plugin-better-tailwindcss";

export default defineConfig([
  globalIgnores(["dist/**", ".astro/**", ".vercel/**"]),
  ...tseslint.configs.recommended,
  ...astro.configs.recommended,
  {
    files: ["**/*.{astro,ts,tsx}"],
    plugins: { "better-tailwindcss": betterTailwind },
    settings: { "better-tailwindcss": { entryPoint: "src/styles/global.css" } },
    rules: {
      // Clases desconocidas, en conflicto o concatenadas. El orden lo decide Prettier.
      ...betterTailwind.configs["correctness-error"].rules,
      "better-tailwindcss/no-duplicate-classes": "error",
    },
  },
]);

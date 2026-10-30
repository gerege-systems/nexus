import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypeScript,
  {
    // The existing UI predates React Compiler lint rules. Keep security and
    // correctness rules active while those broad refactors are migrated
    // incrementally instead of making lint permanently unusable.
    rules: {
      "@typescript-eslint/no-unused-vars": "warn",
      "react-hooks/exhaustive-deps": "warn",
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/immutability": "off",
      "react-hooks/refs": "off",
      "react-hooks/purity": "off",
    },
  },
  {
    // Every HTTP call goes through request() so auth, the refusal parser and
    // error handling stay in one place.
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-globals": ["error", { name: "fetch", message: "Use request() from @/shared/api/request" }],
      "no-restricted-properties": [
        "error",
        { object: "window", property: "fetch", message: "Use request() from @/shared/api/request" },
        { object: "globalThis", property: "fetch", message: "Use request() from @/shared/api/request" },
      ],
    },
  },
  {
    files: ["src/shared/api/request.ts"],
    rules: {
      "no-restricted-globals": "off",
      "no-restricted-properties": "off",
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

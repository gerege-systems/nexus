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
    //
    // The four compiler rules below were "off", which hid them: nothing
    // counted what was left, so nothing shrank. As warnings they are printed
    // on every lint run (`npm run lint` ends with the total) and CI still
    // passes. The count is a ratchet: new code adds none, a file being edited
    // loses the ones it has, and a rule whose count reaches zero becomes
    // "error" here — one at a time, never all four at once.
    //
    // The count, from CI's lint on 2026-11-12 and what was fixed that day:
    // set-state-in-effect 96, refs 12 → 7, purity 10 → 5, immutability 0 —
    // which is why immutability is the first to be an error.
    rules: {
      "@typescript-eslint/no-unused-vars": "warn",
      "react-hooks/exhaustive-deps": "warn",
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/immutability": "error",
      "react-hooks/refs": "warn",
      "react-hooks/purity": "warn",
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

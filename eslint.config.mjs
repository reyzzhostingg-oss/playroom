import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";
export default defineConfig([
  ...nextVitals,
  ...nextTypeScript,
  {
    // Async data-fetch effects update state after external requests; this rule
    // currently flags the established refresh/subscription pattern across the app.
    rules: { "react-hooks/set-state-in-effect": "off" }
  },
  globalIgnores([".next/**","out/**","build/**","next-env.d.ts","supabase/functions/**"])
]);

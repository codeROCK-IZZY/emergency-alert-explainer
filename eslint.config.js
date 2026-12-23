import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["node_modules/", "build/", "data/raw/", "scratch/"] },
  js.configs.recommended,
  {
    languageOptions: { ecmaVersion: 2023, sourceType: "module", globals: { ...globals.node } },
    rules: { "no-empty": ["error", { allowEmptyCatch: true }] },
  },
  { files: ["src/web/**/*.js"], languageOptions: { globals: { ...globals.browser } } },
];

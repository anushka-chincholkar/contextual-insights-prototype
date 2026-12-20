import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Brief §4: components use token names (bg-surface, text-secondary ...), never raw hex values.
const HEX = "/#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?([0-9a-fA-F]{2})?\\b/";
const noRawHex = {
  files: ["**/*.tsx"],
  rules: {
    "no-restricted-syntax": [
      "error",
      {
        selector: `Literal[value=${HEX}]`,
        message: "Use a design token (for example bg-surface or text-secondary), not a raw hex colour.",
      },
      {
        selector: `TemplateElement[value.raw=${HEX}]`,
        message: "Use a design token (for example bg-surface or text-secondary), not a raw hex colour.",
      },
    ],
    // lib/utils.ts registers the brief's type scale; the bare package drops custom sizes.
    "no-restricted-imports": [
      "error",
      { paths: [{ name: "cn", message: 'Import cn from "@/lib/utils".' }] },
    ],
  },
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  noRawHex,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Netlify CLI build output.
    ".netlify/**",
  ]),
]);

export default eslintConfig;

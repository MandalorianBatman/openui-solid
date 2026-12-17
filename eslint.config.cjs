// typescript-eslint and prettier-plugin-organize-imports need TypeScript's JS API, which
// TypeScript 7 does not ship: they use the root-only typescript 5.9; the packages type-check with 7.
const tseslint = require("@typescript-eslint/eslint-plugin");
const typescript = require("@typescript-eslint/parser");
const prettier = require("eslint-config-prettier");
const unusedImports = require("eslint-plugin-unused-imports");
const eslintPluginPrettier = require("eslint-plugin-prettier");

module.exports = [
  {
    ignores: ["**/dist/**", "spec/**"],
  },
  {
    files: ["**/__tests__/**/*.{ts,tsx}", "**/*.test.{ts,tsx}", "**/*.spec.{ts,tsx}"],
    languageOptions: {
      parser: typescript,
      parserOptions: {
        project: "./tsconfig.test.json",
        sourceType: "module",
      },
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    ignores: [
      "**/__tests__/**/*.{ts,tsx}",
      "**/*.test.{ts,tsx}",
      "**/*.spec.{ts,tsx}",
      "*.config.ts",
    ],
    languageOptions: {
      parser: typescript,
      parserOptions: {
        project: "./tsconfig.json",
        sourceType: "module",
      },
    },
    plugins: {
      "@typescript-eslint": tseslint,
      "unused-imports": unusedImports,
      prettier: eslintPluginPrettier,
    },
    rules: {
      "@typescript-eslint/interface-name-prefix": "off",
      "@typescript-eslint/explicit-function-return-type": "off",
      "@typescript-eslint/explicit-module-boundary-types": "off",
      "@typescript-eslint/no-explicit-any": "error",
      "no-undefined": "off",
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          vars: "all",
          varsIgnorePattern: "^_",
          args: "after-used",
          argsIgnorePattern: "^_",
        },
      ],
      "@typescript-eslint/no-use-before-define": [
        "error",
        {
          functions: false,
          classes: false,
          variables: false,
        },
      ],
      "unused-imports/no-unused-imports": "error",
      "no-console": [
        "error",
        {
          allow: ["error", "warn", "info"],
        },
      ],
      ...eslintPluginPrettier.configs.recommended.rules,
    },
  },
  prettier,
];

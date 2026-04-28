import js from "@eslint/js";

export default [
  js.configs.recommended,
  {
    ignores: ["dist/**", "storage/**", "node_modules/**"]
  },
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module"
    },
    rules: {
      "no-console": "off"
    }
  }
];


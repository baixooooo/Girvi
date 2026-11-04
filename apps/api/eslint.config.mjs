import { baseConfig } from "@girvii/eslint-config/base";

export default [
  ...baseConfig,
  {
    ignores: ["dist/**", "node_modules/**", "coverage/**"],
  },
];

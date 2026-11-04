import { reactConfig } from "@girvii/eslint-config/react";

export default [
  ...reactConfig,
  {
    ignores: ["dist/**", "node_modules/**"],
  },
];

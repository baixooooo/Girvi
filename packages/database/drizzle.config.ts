import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./dist/schema/index.js",
  out: "./drizzle",
  dbCredentials: {
    url:
      process.env.DATABASE_URL ||
      "postgresql://girvii:girvii_dev_password@localhost:5432/girvii_dev",
  },
  strict: true,
  verbose: true,
});

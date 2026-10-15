import { createDatabaseClient, type DatabaseInstance } from "@girvii/database";

import { env } from "../config/env.js";
import { logger } from "./logger.js";

let dbInstance: DatabaseInstance | null = null;

export function getDatabase(): DatabaseInstance | null {
  if (!env.DATABASE_URL) {
    return null;
  }

  if (!dbInstance) {
    try {
      dbInstance = createDatabaseClient({
        connectionString: env.DATABASE_URL,
      });
      logger.info("Database client initialized");
    } catch (error) {
      logger.warn(
        { error },
        "Failed to initialize database client. Running in offline/memory mode",
      );
      return null;
    }
  }

  return dbInstance;
}

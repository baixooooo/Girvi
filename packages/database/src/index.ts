import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "./schema/index.js";

export * from "./schema/index.js";

export interface DatabaseClientOptions {
  connectionString: string;
  max?: number;
  prepare?: boolean;
  ssl?: boolean | "require" | "allow" | "prefer" | "verify-full" | object;
}

export function createDatabaseClient(options: DatabaseClientOptions) {
  // Disable prepared statements automatically for Neon connection poolers or pgbouncer transaction mode
  const isPooler =
    options.connectionString.includes("-pooler") ||
    options.connectionString.includes("pooler") ||
    process.env.DATABASE_PREPARE === "false";
  const disablePrepare = options.prepare !== undefined ? !options.prepare : isPooler;

  const queryClient = postgres(options.connectionString, {
    max: options.max ?? 10,
    connect_timeout: 3,
    idle_timeout: 10,
    prepare: !disablePrepare,
    ssl:
      options.ssl !== undefined
        ? options.ssl
        : options.connectionString.includes("sslmode=require")
          ? "require"
          : undefined,
  });

  const db = drizzle(queryClient, { schema });

  return {
    db,
    client: queryClient,
    close: async () => {
      await queryClient.end();
    },
  };
}

export type DatabaseInstance = ReturnType<typeof createDatabaseClient>;
export type { TransactionSql } from "postgres";

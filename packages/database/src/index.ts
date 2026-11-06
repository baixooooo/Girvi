import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "./schema/index.js";

export * from "./schema/index.js";

export interface DatabaseClientOptions {
  connectionString: string;
  max?: number;
}

export function createDatabaseClient(options: DatabaseClientOptions) {
  const queryClient = postgres(options.connectionString, {
    max: options.max ?? 10,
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

import type { Server } from "node:http";

import { app } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./infrastructure/logger.js";

let server: Server | null = null;

function startServer(): void {
  server = app.listen(env.PORT, () => {
    logger.info(`Girvii 2.0 API listening on port ${env.PORT} in ${env.NODE_ENV} mode`);
  });

  const shutdown = (signal: string) => {
    logger.info(`Received ${signal}, initiating graceful shutdown...`);
    if (server) {
      server.close((err) => {
        if (err) {
          logger.error({ err }, "Error during graceful shutdown");
          process.exit(1);
        }
        logger.info("Server closed successfully.");
        process.exit(0);
      });

      // Force exit if close takes too long
      setTimeout(() => {
        logger.error("Graceful shutdown timed out. Forcing process exit.");
        process.exit(1);
      }, 10000).unref();
    } else {
      process.exit(0);
    }
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

startServer();

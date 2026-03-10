/**
 * DevSecOps Guardian Suite - Backend Entry Point
 */

import { serve } from "@hono/node-server";
import { app } from "./api/index.js";
import { config, validateConfig } from "./utils/config.js";
import { logger } from "./utils/logger.js";

// Validate configuration on startup
validateConfig();

// Start server
const server = serve({
  fetch: app.fetch,
  port: config.port,
});

logger.info(`🛡️  Guardian Suite API running on http://localhost:${config.port}`);
logger.info(`   Environment: ${config.env}`);
logger.info(`   LLM Provider: ${config.llm.provider}`);

// Graceful shutdown
process.on("SIGINT", () => {
  logger.info("Shutting down...");
  process.exit(0);
});

process.on("SIGTERM", () => {
  logger.info("Shutting down...");
  process.exit(0);
});

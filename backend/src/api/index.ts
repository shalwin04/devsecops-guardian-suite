/**
 * API setup and configuration
 */

import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger as honoLogger } from "hono/logger";
import { prettyJSON } from "hono/pretty-json";
import { analyzeRouter } from "./routes/analyze.js";
import { webhookRouter } from "./routes/webhook.js";
import { logger } from "../utils/logger.js";

const app = new Hono();

// Middleware
app.use("*", cors());
app.use("*", prettyJSON());
app.use("*", honoLogger());

// Health check
app.get("/health", (c) => {
  return c.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    version: "0.1.0",
  });
});

// API info
app.get("/", (c) => {
  return c.json({
    name: "DevSecOps Guardian Suite API",
    version: "0.1.0",
    endpoints: {
      health: "/health",
      analyze: "/api/analyze",
      webhook: "/api/webhook",
    },
  });
});

// Mount routers
app.route("/api/analyze", analyzeRouter);
app.route("/api/webhook", webhookRouter);

// Error handling
app.onError((err, c) => {
  logger.error("Unhandled error", { error: err.message, stack: err.stack });
  return c.json(
    {
      error: "Internal server error",
      message: err.message,
    },
    500
  );
});

// 404 handler
app.notFound((c) => {
  return c.json({ error: "Not found" }, 404);
});

export { app };

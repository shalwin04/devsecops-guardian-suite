/**
 * API setup and configuration
 */

import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger as honoLogger } from "hono/logger";
import { prettyJSON } from "hono/pretty-json";
import { analyzeRouter } from "./routes/analyze.js";
import { webhookRouter } from "./routes/webhook.js";
import { fixesRouter } from "./routes/fixes.js";
import { reportsRouter } from "./routes/reports.js";
import { policiesRouter } from "./routes/policies.js";
import { logger } from "../utils/logger.js";

const app = new Hono();

// Middleware
app.use("*", cors({
  origin: ["http://localhost:5173", "http://localhost:3001", "http://127.0.0.1:5173", "http://127.0.0.1:3001"],
  allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowHeaders: ["Content-Type", "Authorization"],
  credentials: true,
}));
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
      analyzeGitlab: "/api/analyze/gitlab",
      fixes: "/api/fixes",
      reports: "/api/reports",
      policies: "/api/policies",
      webhook: "/api/webhook",
    },
  });
});

// Mount routers
app.route("/api/analyze", analyzeRouter);
app.route("/api/webhook", webhookRouter);
app.route("/api/fixes", fixesRouter);
app.route("/api/reports", reportsRouter);
app.route("/api/policies", policiesRouter);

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

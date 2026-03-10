/**
 * Analysis API routes
 */

import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { orchestrator } from "../../core/orchestrator.js";
import type { EvidenceGraph, AnalyzeResponse } from "../../types/index.js";
import { logger } from "../../utils/logger.js";

const analyzeRouter = new Hono();

// Request validation schema
const analyzeSchema = z.object({
  projectId: z.number(),
  mrIid: z.number(),
  pipelineId: z.number().optional(),
  modules: z.array(z.enum(["compliance", "security", "cost", "performance", "planning"])).optional(),
});

// Evidence graph schema (simplified for API input)
const evidenceSchema = z.object({
  mrId: z.number(),
  pipelineId: z.number(),
  projectId: z.number(),
  artifacts: z.object({}).passthrough().optional(),
  codeChanges: z.object({
    filesChanged: z.array(z.string()),
    additions: z.number(),
    deletions: z.number(),
    languages: z.array(z.string()),
  }).optional(),
  approvals: z.object({
    required: z.number(),
    current: z.number(),
    approvers: z.array(z.object({
      username: z.string(),
      approvedAt: z.string(),
      mfaEnabled: z.boolean().optional(),
    })),
  }).optional(),
  businessContext: z.object({
    customerFacing: z.boolean(),
    piiInvolved: z.boolean(),
    sprint: z.number().optional(),
    labels: z.array(z.string()),
    milestone: z.string().optional(),
  }).optional(),
});

/**
 * POST /api/analyze
 * Trigger a full Guardian Suite analysis
 */
analyzeRouter.post(
  "/",
  zValidator("json", evidenceSchema),
  async (c) => {
    const evidence = c.req.valid("json") as EvidenceGraph;

    logger.info("Received analysis request", {
      mrId: evidence.mrId,
      projectId: evidence.projectId,
    });

    try {
      const result = await orchestrator.analyze(evidence);

      const response: AnalyzeResponse = {
        jobId: result.id,
        status: "complete",
        result,
      };

      return c.json(response);
    } catch (error) {
      logger.error("Analysis failed", { error });

      const response: AnalyzeResponse = {
        jobId: "",
        status: "failed",
        error: error instanceof Error ? error.message : "Unknown error",
      };

      return c.json(response, 500);
    }
  }
);

/**
 * GET /api/analyze/:jobId
 * Get analysis result by job ID
 */
analyzeRouter.get("/:jobId", async (c) => {
  const jobId = c.req.param("jobId");

  // TODO: Implement job storage and retrieval
  return c.json({ error: "Not implemented" }, 501);
});

export { analyzeRouter };

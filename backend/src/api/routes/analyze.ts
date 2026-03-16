/**
 * Analysis API routes
 */

import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { orchestrator } from "../../core/orchestrator.js";
import { gitlabService } from "../../services/gitlab.js";
import type { EvidenceGraph, AnalyzeResponse } from "../../types/index.js";
import { logger } from "../../utils/logger.js";

const analyzeRouter = new Hono();

// Request validation schema for GitLab MR analysis
const gitlabAnalyzeSchema = z.object({
  projectId: z.union([z.number(), z.string()]),
  mrIid: z.number(),
  pipelineId: z.number().optional(),
  modules: z.array(z.enum(["compliance", "security", "cost", "performance", "planning"])).optional(),
  postComment: z.boolean().optional().default(false),
});

// Evidence graph schema (for direct evidence input)
const evidenceSchema = z.object({
  mrId: z.number(),
  pipelineId: z.number(),
  projectId: z.number(),
  timestamp: z.string().optional(),
  mrAuthor: z.string().optional(),
  artifacts: z.object({}).passthrough().optional(),
  codeChanges: z.object({
    filesChanged: z.array(z.string()),
    additions: z.number(),
    deletions: z.number(),
    languages: z.array(z.string()),
    diff: z.string().optional(),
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
 * Trigger analysis with direct evidence input (for testing/frontend mock)
 */
analyzeRouter.post(
  "/",
  zValidator("json", evidenceSchema),
  async (c) => {
    const evidence = c.req.valid("json") as EvidenceGraph;

    logger.info("Received direct analysis request", {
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
 * POST /api/analyze/gitlab
 * Trigger analysis by fetching data from GitLab
 */
analyzeRouter.post(
  "/gitlab",
  zValidator("json", gitlabAnalyzeSchema),
  async (c) => {
    const { projectId, mrIid, pipelineId, postComment } = c.req.valid("json");

    logger.info("Received GitLab analysis request", {
      projectId,
      mrIid,
      pipelineId,
    });

    try {
      // Build evidence graph from GitLab data
      const evidence = await gitlabService.buildEvidenceGraph(projectId, mrIid, pipelineId);

      // Run analysis
      const result = await orchestrator.analyze(evidence);

      // Optionally post comment to MR
      if (postComment) {
        const comment = formatResultAsComment(result);
        await gitlabService.postMRComment(projectId, mrIid, comment);
      }

      const response: AnalyzeResponse = {
        jobId: result.id,
        status: "complete",
        result,
      };

      return c.json(response);
    } catch (error) {
      logger.error("GitLab analysis failed", { error });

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
 * GET /api/analyze/test-gitlab
 * Test GitLab connection
 */
analyzeRouter.get("/test-gitlab", async (c) => {
  const result = await gitlabService.testConnection();

  if (result.success) {
    return c.json({
      status: "connected",
      user: result.user,
      message: `Successfully connected to GitLab as ${result.user}`,
    });
  } else {
    return c.json({
      status: "failed",
      error: result.error,
      message: "Failed to connect to GitLab. Check your GITLAB_TOKEN.",
    }, 401);
  }
});

/**
 * GET /api/analyze/:jobId
 * Get analysis result by job ID
 */
analyzeRouter.get("/:jobId", async (c) => {
  const jobId = c.req.param("jobId");

  // TODO: Implement job storage and retrieval
  return c.json({ error: "Not implemented", jobId }, 501);
});

/**
 * Format analysis result as a GitLab MR comment
 */
function formatResultAsComment(result: AnalyzeResponse["result"]): string {
  if (!result) return "Analysis failed.";

  const statusEmoji = result.status === "passed" ? "✅" : result.status === "warning" ? "⚠️" : "❌";

  let comment = `## ${statusEmoji} DevSecOps Guardian Suite Analysis\n\n`;
  comment += `**Overall Score:** ${result.overallScore}/100\n`;
  comment += `**Status:** ${result.status.toUpperCase()}\n\n`;

  comment += `### Module Results\n\n`;
  comment += `| Module | Score | Status | Findings |\n`;
  comment += `|--------|-------|--------|----------|\n`;

  for (const [name, moduleResult] of Object.entries(result.moduleResults)) {
    if (moduleResult) {
      const statusIcon = moduleResult.passed ? "✅" : "❌";
      comment += `| ${name} | ${moduleResult.score}/100 | ${statusIcon} | ${moduleResult.findings.length} |\n`;
    }
  }

  // Critical findings
  const criticalFindings = Object.values(result.moduleResults)
    .filter(Boolean)
    .flatMap((m) => m!.findings)
    .filter((f) => f.severity === "critical");

  if (criticalFindings.length > 0) {
    comment += `\n### ❌ Critical Findings (${criticalFindings.length})\n\n`;
    for (const finding of criticalFindings.slice(0, 5)) {
      comment += `- **${finding.title}**\n  ${finding.description}\n`;
    }
    if (criticalFindings.length > 5) {
      comment += `\n_... and ${criticalFindings.length - 5} more_\n`;
    }
  }

  // Top recommendations
  if (result.unifiedRecommendations.length > 0) {
    comment += `\n### 💡 Top Recommendations\n\n`;
    for (const rec of result.unifiedRecommendations.slice(0, 3)) {
      comment += `- **[${rec.priority.toUpperCase()}]** ${rec.title}\n`;
    }
  }

  comment += `\n---\n_Generated by DevSecOps Guardian Suite_`;

  return comment;
}

export { analyzeRouter };

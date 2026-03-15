/**
 * Auto-Fix API routes
 */

import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { gitlabAutoFixService } from "../../services/autofix-gitlab.js";
import { logger } from "../../utils/logger.js";
import type { ModuleFinding } from "../../types/index.js";

const fixesRouter = new Hono();

// Apply fixes schema
const applyFixesSchema = z.object({
  projectId: z.union([z.number(), z.string()]),
  branch: z.string(),
  findings: z.array(z.object({
    id: z.string(),
    severity: z.string(),
    title: z.string(),
    description: z.string(),
    category: z.string(),
    autoFixAvailable: z.boolean(),
    evidence: z.record(z.unknown()).optional(),
  })),
  options: z.object({
    createNewBranch: z.boolean().optional().default(true),
    branchName: z.string().optional(),
    createMR: z.boolean().optional().default(true),
    mrTitle: z.string().optional(),
  }).optional(),
});

/**
 * POST /api/fixes/apply
 * Apply auto-fixes to GitLab repository
 */
fixesRouter.post(
  "/apply",
  zValidator("json", applyFixesSchema),
  async (c) => {
    const { projectId, branch, findings, options } = c.req.valid("json");

    logger.info("Applying auto-fixes", {
      projectId,
      branch,
      findingsCount: findings.length,
    });

    try {
      const result = await gitlabAutoFixService.applyFixes(
        projectId,
        branch,
        findings as ModuleFinding[],
        options
      );

      return c.json({
        success: result.success,
        branch: result.branch,
        commitUrl: result.commitUrl,
        mrUrl: result.mrUrl,
        fixesApplied: result.fixesApplied,
        summary: {
          total: result.fixesApplied.length,
          applied: result.fixesApplied.filter((f) => f.applied).length,
          failed: result.fixesApplied.filter((f) => !f.applied).length,
        },
      });
    } catch (error) {
      logger.error("Failed to apply fixes", { error });
      return c.json({
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      }, 500);
    }
  }
);

/**
 * GET /api/fixes/preview
 * Preview what fixes would be applied (without actually applying)
 */
fixesRouter.post("/preview", async (c) => {
  const body = await c.req.json();
  const findings = body.findings as ModuleFinding[];

  const preview = findings
    .filter((f) => f.autoFixAvailable)
    .map((f) => ({
      id: f.id,
      title: f.title,
      category: f.category,
      fixType: (f.evidence as Record<string, unknown>)?.autoFix
        ? ((f.evidence as Record<string, unknown>).autoFix as { fixType: string }).fixType
        : "unknown",
      suggestedCode: (f.evidence as Record<string, unknown>)?.autoFix
        ? ((f.evidence as Record<string, unknown>).autoFix as { suggestedCode?: string }).suggestedCode
        : null,
      explanation: (f.evidence as Record<string, unknown>)?.autoFix
        ? ((f.evidence as Record<string, unknown>).autoFix as { explanation: string }).explanation
        : null,
    }));

  return c.json({
    fixableCount: preview.length,
    fixes: preview,
  });
});

export { fixesRouter };

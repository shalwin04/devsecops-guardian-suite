/**
 * Policy Configuration API routes
 */

import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import * as fs from "fs";
import * as path from "path";
import * as yaml from "js-yaml";
import { logger } from "../../utils/logger.js";
import type { PolicyRule } from "../../types/index.js";

const policiesRouter = new Hono();

// Get policies directory
function getPoliciesDir(): string {
  return path.resolve(process.cwd(), "../.compliance");
}

interface PolicyFile {
  framework: string;
  version: string;
  description: string;
  requirements?: Record<string, unknown>;
  rules?: PolicyRule[];
}

/**
 * GET /api/policies
 * List all policy files and their rules
 */
policiesRouter.get("/", async (c) => {
  try {
    const policiesDir = getPoliciesDir();

    if (!fs.existsSync(policiesDir)) {
      return c.json({ policies: [], message: "No policies directory found" });
    }

    const files = fs.readdirSync(policiesDir).filter(
      (f) => f.endsWith(".yml") || f.endsWith(".yaml")
    );

    const policies = [];

    for (const file of files) {
      const filePath = path.join(policiesDir, file);
      const content = fs.readFileSync(filePath, "utf8");
      const parsed = yaml.load(content) as PolicyFile;

      const ruleCount = countRules(parsed);

      policies.push({
        filename: file,
        framework: parsed.framework || file.replace(/\.(yml|yaml)$/, ""),
        version: parsed.version || "1.0",
        description: parsed.description || "",
        ruleCount,
      });
    }

    return c.json({ policies });
  } catch (error) {
    logger.error("Failed to list policies", { error });
    return c.json({ error: "Failed to list policies" }, 500);
  }
});

/**
 * GET /api/policies/:filename
 * Get a specific policy file content
 */
policiesRouter.get("/:filename", async (c) => {
  try {
    const filename = c.req.param("filename");
    const policiesDir = getPoliciesDir();
    const filePath = path.join(policiesDir, filename);

    if (!fs.existsSync(filePath)) {
      return c.json({ error: "Policy file not found" }, 404);
    }

    const content = fs.readFileSync(filePath, "utf8");
    const parsed = yaml.load(content) as PolicyFile;

    return c.json({
      filename,
      content: parsed,
      raw: content,
    });
  } catch (error) {
    logger.error("Failed to get policy", { error });
    return c.json({ error: "Failed to get policy" }, 500);
  }
});

// Schema for updating a policy
const updatePolicySchema = z.object({
  content: z.record(z.unknown()),
});

/**
 * PUT /api/policies/:filename
 * Update a policy file
 */
policiesRouter.put(
  "/:filename",
  zValidator("json", updatePolicySchema),
  async (c) => {
    try {
      const filename = c.req.param("filename");
      const { content } = c.req.valid("json");
      const policiesDir = getPoliciesDir();
      const filePath = path.join(policiesDir, filename);

      // Validate filename
      if (!filename.endsWith(".yml") && !filename.endsWith(".yaml")) {
        return c.json({ error: "Invalid filename" }, 400);
      }

      // Convert to YAML and save
      const yamlContent = yaml.dump(content, { indent: 2 });
      fs.writeFileSync(filePath, yamlContent, "utf8");

      logger.info("Policy updated", { filename });

      return c.json({
        success: true,
        filename,
        message: "Policy updated successfully",
      });
    } catch (error) {
      logger.error("Failed to update policy", { error });
      return c.json({ error: "Failed to update policy" }, 500);
    }
  }
);

// Schema for adding a rule
const addRuleSchema = z.object({
  id: z.string(),
  name: z.string(),
  severity: z.enum(["critical", "high", "medium", "low"]),
  condition: z.string(),
  message: z.string(),
});

/**
 * POST /api/policies/:filename/rules
 * Add a new rule to a policy
 */
policiesRouter.post(
  "/:filename/rules",
  zValidator("json", addRuleSchema),
  async (c) => {
    try {
      const filename = c.req.param("filename");
      const newRule = c.req.valid("json");
      const policiesDir = getPoliciesDir();
      const filePath = path.join(policiesDir, filename);

      if (!fs.existsSync(filePath)) {
        return c.json({ error: "Policy file not found" }, 404);
      }

      const content = fs.readFileSync(filePath, "utf8");
      const parsed = yaml.load(content) as PolicyFile;

      // Add rule to rules array
      if (!parsed.rules) {
        parsed.rules = [];
      }

      // Check for duplicate ID
      if (parsed.rules.some((r) => r.id === newRule.id)) {
        return c.json({ error: "Rule with this ID already exists" }, 400);
      }

      parsed.rules.push(newRule as PolicyRule);

      // Save
      const yamlContent = yaml.dump(parsed, { indent: 2 });
      fs.writeFileSync(filePath, yamlContent, "utf8");

      logger.info("Rule added to policy", { filename, ruleId: newRule.id });

      return c.json({
        success: true,
        rule: newRule,
        message: "Rule added successfully",
      });
    } catch (error) {
      logger.error("Failed to add rule", { error });
      return c.json({ error: "Failed to add rule" }, 500);
    }
  }
);

/**
 * DELETE /api/policies/:filename/rules/:ruleId
 * Delete a rule from a policy
 */
policiesRouter.delete("/:filename/rules/:ruleId", async (c) => {
  try {
    const filename = c.req.param("filename");
    const ruleId = c.req.param("ruleId");
    const policiesDir = getPoliciesDir();
    const filePath = path.join(policiesDir, filename);

    if (!fs.existsSync(filePath)) {
      return c.json({ error: "Policy file not found" }, 404);
    }

    const content = fs.readFileSync(filePath, "utf8");
    const parsed = yaml.load(content) as PolicyFile;

    if (!parsed.rules) {
      return c.json({ error: "No rules found in policy" }, 404);
    }

    const initialLength = parsed.rules.length;
    parsed.rules = parsed.rules.filter((r) => r.id !== ruleId);

    if (parsed.rules.length === initialLength) {
      return c.json({ error: "Rule not found" }, 404);
    }

    // Save
    const yamlContent = yaml.dump(parsed, { indent: 2 });
    fs.writeFileSync(filePath, yamlContent, "utf8");

    logger.info("Rule deleted from policy", { filename, ruleId });

    return c.json({
      success: true,
      message: "Rule deleted successfully",
    });
  } catch (error) {
    logger.error("Failed to delete rule", { error });
    return c.json({ error: "Failed to delete rule" }, 500);
  }
});

// Schema for creating a new policy
const createPolicySchema = z.object({
  framework: z.string(),
  version: z.string().optional().default("1.0"),
  description: z.string().optional().default(""),
  rules: z.array(addRuleSchema).optional().default([]),
});

/**
 * POST /api/policies
 * Create a new policy file
 */
policiesRouter.post(
  "/",
  zValidator("json", createPolicySchema),
  async (c) => {
    try {
      const policy = c.req.valid("json");
      const policiesDir = getPoliciesDir();
      const filename = `${policy.framework.toLowerCase().replace(/\s+/g, "-")}.yml`;
      const filePath = path.join(policiesDir, filename);

      if (fs.existsSync(filePath)) {
        return c.json({ error: "Policy file already exists" }, 400);
      }

      // Ensure directory exists
      if (!fs.existsSync(policiesDir)) {
        fs.mkdirSync(policiesDir, { recursive: true });
      }

      const yamlContent = yaml.dump(policy, { indent: 2 });
      fs.writeFileSync(filePath, yamlContent, "utf8");

      logger.info("Policy created", { filename });

      return c.json({
        success: true,
        filename,
        message: "Policy created successfully",
      });
    } catch (error) {
      logger.error("Failed to create policy", { error });
      return c.json({ error: "Failed to create policy" }, 500);
    }
  }
);

/**
 * Count rules in a policy file
 */
function countRules(parsed: PolicyFile): number {
  let count = 0;

  if (parsed.rules && Array.isArray(parsed.rules)) {
    count += parsed.rules.length;
  }

  if (parsed.requirements) {
    for (const req of Object.values(parsed.requirements)) {
      if (req && typeof req === "object" && "checks" in req) {
        const checks = (req as { checks?: unknown[] }).checks;
        if (Array.isArray(checks)) {
          count += checks.length;
        }
      }
    }
  }

  return count;
}

export { policiesRouter };

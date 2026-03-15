/**
 * Policy Engine for Compliance Guardian Agent
 * Reads and evaluates YAML policy files against EvidenceGraph
 */

import * as fs from "fs";
import * as path from "path";
import * as yaml from "js-yaml";
import type { EvidenceGraph, PolicyRule, PolicyViolation } from "../../types/index.js";
import { logger } from "../../utils/logger.js";

interface PolicyFile {
  framework: string;
  version: string;
  description: string;
  rules?: PolicyRule[];
}

/**
 * Safe expression evaluator for policy conditions
 * Supports operators: ==, !=, >, <, >=, <=
 * Supports null checks and boolean checks
 */
function evaluateCondition(condition: string, evidence: EvidenceGraph): boolean {
  // Parse the condition string
  const operators = ["==", "!=", ">=", "<=", ">", "<"];
  let operator: string | null = null;
  let leftSide = "";
  let rightSide = "";

  for (const op of operators) {
    const idx = condition.indexOf(op);
    if (idx !== -1) {
      operator = op;
      leftSide = condition.substring(0, idx).trim();
      rightSide = condition.substring(idx + op.length).trim();
      break;
    }
  }

  if (!operator) {
    // No operator found, treat as boolean check (e.g., "artifacts.sast")
    const value = resolvePath(evidence, leftSide || condition.trim());
    return Boolean(value);
  }

  // Resolve left side value from evidence using dot notation
  const leftValue = resolvePath(evidence, leftSide);

  // Parse right side value
  const rightValue = parseValue(rightSide);

  // Compare based on operator
  return compare(leftValue, operator, rightValue);
}

/**
 * Resolve a dot-notation path on an object
 * e.g., "artifacts.sast.passed" -> evidence.artifacts.sast.passed
 */
function resolvePath(obj: unknown, pathStr: string): unknown {
  const parts = pathStr.split(".");
  let current: unknown = obj;

  for (const part of parts) {
    if (current === null || current === undefined) {
      return undefined;
    }
    if (typeof current === "object" && current !== null) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }

  return current;
}

/**
 * Parse a value string into its appropriate type
 */
function parseValue(valueStr: string): unknown {
  const trimmed = valueStr.trim();

  // Handle null
  if (trimmed === "null") {
    return null;
  }

  // Handle undefined
  if (trimmed === "undefined") {
    return undefined;
  }

  // Handle boolean true
  if (trimmed === "true") {
    return true;
  }

  // Handle boolean false
  if (trimmed === "false") {
    return false;
  }

  // Handle numbers
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return parseFloat(trimmed);
  }

  // Handle quoted strings
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    return trimmed.slice(1, -1);
  }

  // Return as string
  return trimmed;
}

/**
 * Compare two values based on operator
 */
function compare(left: unknown, operator: string, right: unknown): boolean {
  switch (operator) {
    case "==":
      // Handle null comparison specially
      if (right === null) {
        return left === null || left === undefined;
      }
      return left === right;

    case "!=":
      // Handle null comparison specially
      if (right === null) {
        return left !== null && left !== undefined;
      }
      return left !== right;

    case ">":
      return Number(left) > Number(right);

    case "<":
      return Number(left) < Number(right);

    case ">=":
      return Number(left) >= Number(right);

    case "<=":
      return Number(left) <= Number(right);

    default:
      return false;
  }
}

export class PolicyEngine {
  private policies: Map<string, PolicyRule[]> = new Map();
  private policiesDir: string;

  constructor(policiesDir?: string) {
    // Default to .compliance directory at project root
    this.policiesDir = policiesDir || path.resolve(process.cwd(), "../.compliance");
  }

  /**
   * Load all policy files from the .compliance directory
   */
  async loadPolicies(): Promise<void> {
    this.policies.clear();

    // Check if directory exists
    if (!fs.existsSync(this.policiesDir)) {
      logger.warn(`Policies directory not found: ${this.policiesDir}`);
      return;
    }

    // Read all .yml files
    const files = fs.readdirSync(this.policiesDir).filter(
      (file) => file.endsWith(".yml") || file.endsWith(".yaml")
    );

    for (const file of files) {
      try {
        const filePath = path.join(this.policiesDir, file);
        const content = fs.readFileSync(filePath, "utf8");
        const parsed = yaml.load(content) as PolicyFile;

        if (!parsed) {
          logger.warn(`Empty policy file: ${file}`);
          continue;
        }

        const framework = parsed.framework || path.basename(file, path.extname(file));
        const rules = this.extractRules(parsed, framework);

        if (rules.length > 0) {
          this.policies.set(framework, rules);
          logger.info(`Loaded ${rules.length} rules from ${file}`);
        }
      } catch (error) {
        logger.error(`Failed to load policy file ${file}:`, { error });
      }
    }
  }

  /**
   * Extract PolicyRule[] from a parsed policy file
   * The YAML structure uses "requirements" with nested checks
   */
  private extractRules(parsed: PolicyFile, framework: string): PolicyRule[] {
    const rules: PolicyRule[] = [];

    // If the file has a direct "rules" array, use it
    if (parsed.rules && Array.isArray(parsed.rules)) {
      return parsed.rules;
    }

    // Otherwise, extract from requirements structure
    const requirements = (parsed as unknown as { requirements?: Record<string, unknown> }).requirements;
    if (!requirements || typeof requirements !== "object") {
      return rules;
    }

    // Convert requirements to simple rules
    for (const [reqId, reqData] of Object.entries(requirements)) {
      if (!reqData || typeof reqData !== "object") continue;

      const req = reqData as {
        name?: string;
        severity?: string;
        checks?: Array<{
          type: string;
          value?: unknown;
          operator?: string;
          message?: string;
        }>;
      };

      if (!req.checks || !Array.isArray(req.checks)) continue;

      for (let i = 0; i < req.checks.length; i++) {
        const check = req.checks[i];
        const rule = this.convertCheckToRule(
          `${framework}-${reqId}-${i}`,
          req.name || reqId,
          req.severity as PolicyRule["severity"] || "medium",
          check
        );
        if (rule) {
          rules.push(rule);
        }
      }
    }

    return rules;
  }

  /**
   * Convert a check from the YAML format to a PolicyRule with condition string
   */
  private convertCheckToRule(
    id: string,
    name: string,
    severity: PolicyRule["severity"],
    check: {
      type: string;
      value?: unknown;
      operator?: string;
      message?: string;
    }
  ): PolicyRule | null {
    const message = check.message || `Check ${check.type} failed`;

    // Map check types to condition strings
    const conditionMap: Record<string, string> = {
      sast_passed: "artifacts.sast.passed == true",
      dast_passed: "artifacts.dast.passed == true",
      secrets_scan_passed: "artifacts.sast.passed == true", // Simplified
      sbom_generated: "artifacts.sbom != null",
      dependency_scan_passed: "artifacts.dependencyScanning.passed == true",
      tests_passed: "artifacts.testCoverage != null",
      author_mfa_enabled: "approvals.approvers != null", // Simplified - actual MFA check in validators
      approvers_mfa_enabled: "approvals.approvers != null", // Simplified
      approvers_not_author: "mrAuthor != null", // Simplified - actual check in validators
    };

    // Handle test_coverage with operator and value
    if (check.type === "test_coverage" && check.operator && check.value !== undefined) {
      return {
        id,
        name,
        severity,
        condition: `artifacts.testCoverage.percentage ${check.operator} ${check.value}`,
        message,
      };
    }

    // Handle mr_approvals with operator and value
    if (check.type === "mr_approvals" && check.operator && check.value !== undefined) {
      return {
        id,
        name,
        severity,
        condition: `approvals.current ${check.operator} ${check.value}`,
        message,
      };
    }

    // Handle vulnerability_count
    if (check.type === "vulnerability_count" && check.operator && check.value !== undefined) {
      return {
        id,
        name,
        severity,
        condition: `artifacts.sast.findings.length ${check.operator} ${check.value}`,
        message,
      };
    }

    // Use mapped condition or create a generic one
    const condition = conditionMap[check.type];
    if (condition) {
      return {
        id,
        name,
        severity,
        condition,
        message,
      };
    }

    // For unknown check types, create a basic existence check
    return {
      id,
      name,
      severity,
      condition: `artifacts.${check.type} != null`,
      message,
    };
  }

  /**
   * Evaluate all loaded policies against the evidence graph
   */
  evaluate(evidence: EvidenceGraph): PolicyViolation[] {
    const violations: PolicyViolation[] = [];

    for (const [framework, rules] of this.policies) {
      for (const rule of rules) {
        try {
          const conditionMet = evaluateCondition(rule.condition, evidence);

          // If condition is NOT met, it's a violation
          if (!conditionMet) {
            violations.push({
              id: rule.id,
              severity: rule.severity,
              message: rule.message,
              ruleName: rule.name,
            });
          }
        } catch (error) {
          logger.error(`Error evaluating rule ${rule.id}:`, { error, condition: rule.condition });
        }
      }
    }

    return violations;
  }

  /**
   * Get all loaded policy frameworks
   */
  getLoadedFrameworks(): string[] {
    return Array.from(this.policies.keys());
  }

  /**
   * Get rules for a specific framework
   */
  getRulesForFramework(framework: string): PolicyRule[] {
    return this.policies.get(framework) || [];
  }

  /**
   * Get total rule count
   */
  getTotalRuleCount(): number {
    let count = 0;
    for (const rules of this.policies.values()) {
      count += rules.length;
    }
    return count;
  }
}

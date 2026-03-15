/**
 * Compliance Guardian Agent
 * Handles policy-as-code compliance checking and audit report generation
 */

import { BaseAgent } from "../base.js";
import type { EvidenceGraph, ModuleResult, ModuleFinding, Recommendation, PolicyViolation } from "../../types/index.js";
import { PolicyEngine } from "./policy-engine.js";
import {
  validateApprovals,
  validateSeparationOfDuties,
  validateMFA,
  validateSAST,
  validateDAST,
  validateSBOM,
  validateTestCoverage,
  validateLicenseCompliance,
  validateContainerScanning,
} from "./validators.js";

export class ComplianceAgent extends BaseAgent {
  private policyEngine: PolicyEngine;
  private policiesLoaded: boolean = false;

  constructor() {
    super("compliance");
    this.policyEngine = new PolicyEngine();
  }

  async analyze(evidence: EvidenceGraph): Promise<ModuleResult> {
    const startTime = Date.now();
    this.log("Starting compliance analysis", { mrId: evidence.mrId });

    // Load policies if not already loaded
    if (!this.policiesLoaded) {
      await this.policyEngine.loadPolicies();
      this.policiesLoaded = true;
      this.log("Loaded policies", {
        frameworks: this.policyEngine.getLoadedFrameworks(),
        totalRules: this.policyEngine.getTotalRuleCount(),
      });
    }

    const findings: ModuleFinding[] = [];
    const recommendations: Recommendation[] = [];

    // Run policy engine evaluation
    const policyViolations = this.policyEngine.evaluate(evidence);
    const policyFindings = this.convertPolicyViolationsToFindings(policyViolations);
    findings.push(...policyFindings);

    // Run individual validators
    findings.push(...validateApprovals(evidence));
    findings.push(...validateSeparationOfDuties(evidence));
    findings.push(...validateMFA(evidence));
    findings.push(...validateSAST(evidence));
    findings.push(...validateDAST(evidence));
    findings.push(...validateSBOM(evidence));
    findings.push(...validateTestCoverage(evidence, 80));
    findings.push(...validateLicenseCompliance(evidence));
    findings.push(...validateContainerScanning(evidence));

    // Deduplicate findings by ID
    const deduplicatedFindings = this.deduplicateFindings(findings);

    // Generate recommendations
    recommendations.push(...this.generateRecommendations(deduplicatedFindings, evidence));
    recommendations.push(...this.generatePolicyRecommendations(policyViolations));

    const executionTime = Date.now() - startTime;
    this.log("Compliance analysis complete", {
      findingsCount: deduplicatedFindings.length,
      policyViolationsCount: policyViolations.length,
      executionTime,
    });

    return this.buildResult(deduplicatedFindings, recommendations, executionTime);
  }

  /**
   * Convert policy violations to ModuleFindings
   */
  private convertPolicyViolationsToFindings(violations: PolicyViolation[]): ModuleFinding[] {
    return violations.map((violation) =>
      this.createFinding(
        `policy-${violation.id}`,
        violation.severity,
        `Policy Violation: ${violation.ruleName}`,
        violation.message,
        "policy",
        false,
        {
          ruleId: violation.id,
          ruleName: violation.ruleName,
        }
      )
    );
  }

  /**
   * Deduplicate findings by ID
   */
  private deduplicateFindings(findings: ModuleFinding[]): ModuleFinding[] {
    const seen = new Map<string, ModuleFinding>();

    for (const finding of findings) {
      // Use the finding ID without the module prefix for deduplication
      const baseId = finding.id.replace(/^compliance-/, "");

      if (!seen.has(baseId)) {
        seen.set(baseId, finding);
      } else {
        // Keep the higher severity finding
        const existing = seen.get(baseId)!;
        if (this.getSeverityWeight(finding.severity) > this.getSeverityWeight(existing.severity)) {
          seen.set(baseId, finding);
        }
      }
    }

    return Array.from(seen.values());
  }

  /**
   * Get numeric weight for severity comparison
   */
  private getSeverityWeight(severity: ModuleFinding["severity"]): number {
    const weights: Record<ModuleFinding["severity"], number> = {
      critical: 5,
      high: 4,
      medium: 3,
      low: 2,
      info: 1,
    };
    return weights[severity];
  }

  /**
   * Generate recommendations based on findings
   */
  private generateRecommendations(
    findings: ModuleFinding[],
    evidence: EvidenceGraph
  ): Recommendation[] {
    const recommendations: Recommendation[] = [];

    // Check for SAST issues
    if (findings.some((f) => f.id.includes("sast"))) {
      recommendations.push(
        this.createRecommendation(
          "fix-sast",
          "immediate",
          "Fix SAST findings",
          "Review and fix static analysis security findings before merging",
          "Blocks compliance, reduces security risk",
          true
        )
      );
    }

    // Check for missing SBOM
    if (findings.some((f) => f.id.includes("sbom"))) {
      recommendations.push(
        this.createRecommendation(
          "generate-sbom",
          "short-term",
          "Enable SBOM generation",
          "Configure pipeline to generate Software Bill of Materials in CycloneDX or SPDX format",
          "Required for supply chain compliance",
          true
        )
      );
    }

    // Check for low coverage
    if (findings.some((f) => f.id.includes("coverage"))) {
      recommendations.push(
        this.createRecommendation(
          "increase-coverage",
          "short-term",
          "Increase test coverage",
          "Add tests to increase code coverage to 80%+",
          "Improves code quality and compliance",
          false
        )
      );
    }

    // Check for approval issues
    if (findings.some((f) => f.id.includes("approval"))) {
      recommendations.push(
        this.createRecommendation(
          "get-approvals",
          "immediate",
          "Obtain required approvals",
          "Request code review and approval from team members",
          "Required for compliance",
          false
        )
      );
    }

    // Check for separation of duties violation
    if (findings.some((f) => f.id.includes("self-approval"))) {
      recommendations.push(
        this.createRecommendation(
          "fix-self-approval",
          "immediate",
          "Remove self-approval",
          "MR author cannot approve their own changes. Request approval from another team member.",
          "Critical compliance requirement",
          false
        )
      );
    }

    // Check for MFA issues
    if (findings.some((f) => f.id.includes("mfa"))) {
      recommendations.push(
        this.createRecommendation(
          "enable-mfa",
          "short-term",
          "Enable MFA for all approvers",
          "Ensure all team members have multi-factor authentication enabled",
          "Improves security posture",
          false
        )
      );
    }

    // Check for license compliance issues
    if (findings.some((f) => f.id.includes("license"))) {
      recommendations.push(
        this.createRecommendation(
          "fix-licenses",
          "immediate",
          "Resolve license compliance issues",
          "Review and replace dependencies with disallowed licenses",
          "Required for legal compliance",
          false
        )
      );
    }

    // Check for container scanning issues
    if (findings.some((f) => f.id.includes("container"))) {
      recommendations.push(
        this.createRecommendation(
          "fix-container-scan",
          "immediate",
          "Enable container scanning",
          "Configure container scanning in the CI/CD pipeline for Dockerfile changes",
          "Required for container security compliance",
          true
        )
      );
    }

    return recommendations;
  }

  /**
   * Generate recommendations for policy violations
   */
  private generatePolicyRecommendations(violations: PolicyViolation[]): Recommendation[] {
    const recommendations: Recommendation[] = [];

    // Group violations by severity
    const criticalViolations = violations.filter((v) => v.severity === "critical");
    const highViolations = violations.filter((v) => v.severity === "high");

    if (criticalViolations.length > 0) {
      recommendations.push(
        this.createRecommendation(
          "fix-critical-policy",
          "immediate",
          `Address ${criticalViolations.length} critical policy violation(s)`,
          `Critical policy violations must be resolved: ${criticalViolations.map((v) => v.ruleName).join(", ")}`,
          "Blocks merge, compliance required",
          false
        )
      );
    }

    if (highViolations.length > 0) {
      recommendations.push(
        this.createRecommendation(
          "fix-high-policy",
          "immediate",
          `Address ${highViolations.length} high-severity policy violation(s)`,
          `High-severity policy violations should be resolved: ${highViolations.map((v) => v.ruleName).join(", ")}`,
          "Important for compliance",
          false
        )
      );
    }

    return recommendations;
  }
}

// Export singleton instance
export const complianceAgent = new ComplianceAgent();

// Re-export for external use
export { PolicyEngine } from "./policy-engine.js";
export * from "./validators.js";

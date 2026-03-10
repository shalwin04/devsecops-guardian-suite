/**
 * Compliance Guardian Agent
 * Handles policy-as-code compliance checking and audit report generation
 */

import { BaseAgent } from "../base.js";
import type { EvidenceGraph, ModuleResult, ModuleFinding, Recommendation } from "../../types/index.js";

export class ComplianceAgent extends BaseAgent {
  constructor() {
    super("compliance");
  }

  async analyze(evidence: EvidenceGraph): Promise<ModuleResult> {
    const startTime = Date.now();
    this.log("Starting compliance analysis", { mrId: evidence.mrId });

    const findings: ModuleFinding[] = [];
    const recommendations: Recommendation[] = [];

    // Check MR approvals
    const approvalFindings = this.checkApprovals(evidence);
    findings.push(...approvalFindings);

    // Check security scans
    const securityScanFindings = this.checkSecurityScans(evidence);
    findings.push(...securityScanFindings);

    // Check SBOM requirements
    const sbomFindings = this.checkSBOM(evidence);
    findings.push(...sbomFindings);

    // Check test coverage
    const coverageFindings = this.checkTestCoverage(evidence);
    findings.push(...coverageFindings);

    // Check separation of duties
    const sodFindings = this.checkSeparationOfDuties(evidence);
    findings.push(...sodFindings);

    // Generate recommendations
    recommendations.push(...this.generateRecommendations(findings, evidence));

    const executionTime = Date.now() - startTime;
    this.log("Compliance analysis complete", {
      findingsCount: findings.length,
      executionTime,
    });

    return this.buildResult(findings, recommendations, executionTime);
  }

  /**
   * Check MR approval requirements
   */
  private checkApprovals(evidence: EvidenceGraph): ModuleFinding[] {
    const findings: ModuleFinding[] = [];
    const { approvals } = evidence;

    if (!approvals) {
      findings.push(
        this.createFinding(
          "no-approval-data",
          "medium",
          "No approval data available",
          "Could not retrieve MR approval information",
          "approvals"
        )
      );
      return findings;
    }

    // Check minimum approvals
    if (approvals.current < approvals.required) {
      findings.push(
        this.createFinding(
          "insufficient-approvals",
          "high",
          "Insufficient MR approvals",
          `MR requires ${approvals.required} approvals but has ${approvals.current}`,
          "approvals",
          false,
          { required: approvals.required, current: approvals.current }
        )
      );
    }

    // Check MFA status of approvers
    const nonMfaApprovers = approvals.approvers.filter((a) => !a.mfaEnabled);
    if (nonMfaApprovers.length > 0) {
      findings.push(
        this.createFinding(
          "approvers-no-mfa",
          "medium",
          "Approvers without MFA",
          `${nonMfaApprovers.length} approver(s) do not have MFA enabled`,
          "authentication",
          false,
          { approvers: nonMfaApprovers.map((a) => a.username) }
        )
      );
    }

    return findings;
  }

  /**
   * Check security scan requirements
   */
  private checkSecurityScans(evidence: EvidenceGraph): ModuleFinding[] {
    const findings: ModuleFinding[] = [];
    const { artifacts } = evidence;

    if (!artifacts) {
      findings.push(
        this.createFinding(
          "no-artifacts",
          "high",
          "No security artifacts found",
          "Pipeline did not produce security scan artifacts",
          "security-scans"
        )
      );
      return findings;
    }

    // Check SAST
    if (!artifacts.sast) {
      findings.push(
        this.createFinding(
          "no-sast",
          "high",
          "SAST scan not performed",
          "Static Application Security Testing is required",
          "security-scans"
        )
      );
    } else if (!artifacts.sast.passed) {
      findings.push(
        this.createFinding(
          "sast-failed",
          "critical",
          "SAST scan failed",
          `SAST found ${artifacts.sast.findings.length} security issues`,
          "security-scans",
          true,
          { findings: artifacts.sast.findings }
        )
      );
    }

    // Check DAST
    if (!artifacts.dast) {
      findings.push(
        this.createFinding(
          "no-dast",
          "medium",
          "DAST scan not performed",
          "Dynamic Application Security Testing is recommended",
          "security-scans"
        )
      );
    } else if (!artifacts.dast.passed) {
      findings.push(
        this.createFinding(
          "dast-failed",
          "high",
          "DAST scan failed",
          `DAST found ${artifacts.dast.findings.length} security issues`,
          "security-scans",
          true,
          { findings: artifacts.dast.findings }
        )
      );
    }

    // Check dependency scanning
    if (!artifacts.dependencyScanning) {
      findings.push(
        this.createFinding(
          "no-dependency-scan",
          "medium",
          "Dependency scanning not performed",
          "Dependency vulnerability scanning is recommended",
          "security-scans"
        )
      );
    } else if (!artifacts.dependencyScanning.passed) {
      findings.push(
        this.createFinding(
          "dependency-scan-failed",
          "high",
          "Dependency scan found vulnerabilities",
          `Found ${artifacts.dependencyScanning.findings.length} vulnerable dependencies`,
          "security-scans",
          true
        )
      );
    }

    return findings;
  }

  /**
   * Check SBOM requirements
   */
  private checkSBOM(evidence: EvidenceGraph): ModuleFinding[] {
    const findings: ModuleFinding[] = [];
    const { artifacts } = evidence;

    if (!artifacts?.sbom) {
      findings.push(
        this.createFinding(
          "no-sbom",
          "medium",
          "SBOM not generated",
          "Software Bill of Materials is required for compliance",
          "sbom",
          true
        )
      );
    }

    return findings;
  }

  /**
   * Check test coverage requirements
   */
  private checkTestCoverage(evidence: EvidenceGraph): ModuleFinding[] {
    const findings: ModuleFinding[] = [];
    const coverage = evidence.artifacts?.testCoverage;

    if (!coverage) {
      findings.push(
        this.createFinding(
          "no-coverage",
          "medium",
          "No test coverage data",
          "Test coverage reporting is recommended",
          "testing"
        )
      );
      return findings;
    }

    if (coverage.percentage < 80) {
      findings.push(
        this.createFinding(
          "low-coverage",
          coverage.percentage < 50 ? "high" : "medium",
          "Test coverage below threshold",
          `Test coverage is ${coverage.percentage}% (minimum 80% required)`,
          "testing",
          false,
          { coverage: coverage.percentage }
        )
      );
    }

    return findings;
  }

  /**
   * Check separation of duties
   */
  private checkSeparationOfDuties(evidence: EvidenceGraph): ModuleFinding[] {
    const findings: ModuleFinding[] = [];

    // TODO: Get MR author from evidence and compare with approvers
    // This would require additional data in the evidence graph

    return findings;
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
          "Configure pipeline to generate Software Bill of Materials",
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

    return recommendations;
  }
}

// Export singleton instance
export const complianceAgent = new ComplianceAgent();

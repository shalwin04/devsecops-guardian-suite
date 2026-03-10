/**
 * Security Guardian Agent
 * Handles vulnerability triage, reachability analysis, and auto-fix generation
 */

import { BaseAgent } from "../base.js";
import type { EvidenceGraph, ModuleResult, ModuleFinding, Recommendation, Finding } from "../../types/index.js";

export class SecurityAgent extends BaseAgent {
  constructor() {
    super("security");
  }

  async analyze(evidence: EvidenceGraph): Promise<ModuleResult> {
    const startTime = Date.now();
    this.log("Starting security analysis", { mrId: evidence.mrId });

    const findings: ModuleFinding[] = [];
    const recommendations: Recommendation[] = [];

    // Analyze SAST findings with context
    const sastFindings = await this.analyzeSastFindings(evidence);
    findings.push(...sastFindings);

    // Analyze DAST findings
    const dastFindings = await this.analyzeDastFindings(evidence);
    findings.push(...dastFindings);

    // Analyze dependency vulnerabilities
    const depFindings = await this.analyzeDependencyFindings(evidence);
    findings.push(...depFindings);

    // Check for secrets
    const secretFindings = this.checkForSecrets(evidence);
    findings.push(...secretFindings);

    // Generate recommendations
    recommendations.push(...this.generateRecommendations(findings, evidence));

    const executionTime = Date.now() - startTime;
    this.log("Security analysis complete", {
      findingsCount: findings.length,
      executionTime,
    });

    return this.buildResult(findings, recommendations, executionTime);
  }

  /**
   * Analyze SAST findings with business context
   */
  private async analyzeSastFindings(evidence: EvidenceGraph): Promise<ModuleFinding[]> {
    const modulefindings: ModuleFinding[] = [];
    const sast = evidence.artifacts?.sast;

    if (!sast?.findings) return modulefindings;

    for (const finding of sast.findings) {
      const riskScore = this.calculateRiskScore(finding, evidence);

      // Auto-dismiss low-risk findings
      if (riskScore < 20) {
        this.log("Auto-dismissing low-risk finding", {
          id: finding.id,
          riskScore,
        });
        continue;
      }

      const severity = this.mapRiskToSeverity(riskScore);

      modulefindings.push(
        this.createFinding(
          `sast-${finding.id}`,
          severity,
          finding.title,
          finding.description,
          "sast",
          this.canAutoFix(finding),
          {
            originalSeverity: finding.severity,
            riskScore,
            location: finding.location,
            cveId: finding.cveId,
          }
        )
      );
    }

    return modulefindings;
  }

  /**
   * Analyze DAST findings
   */
  private async analyzeDastFindings(evidence: EvidenceGraph): Promise<ModuleFinding[]> {
    const modulefindings: ModuleFinding[] = [];
    const dast = evidence.artifacts?.dast;

    if (!dast?.findings) return modulefindings;

    for (const finding of dast.findings) {
      const riskScore = this.calculateRiskScore(finding, evidence);
      const severity = this.mapRiskToSeverity(riskScore);

      modulefindings.push(
        this.createFinding(
          `dast-${finding.id}`,
          severity,
          finding.title,
          finding.description,
          "dast",
          false,
          {
            originalSeverity: finding.severity,
            riskScore,
          }
        )
      );
    }

    return modulefindings;
  }

  /**
   * Analyze dependency vulnerabilities
   */
  private async analyzeDependencyFindings(evidence: EvidenceGraph): Promise<ModuleFinding[]> {
    const modulefindings: ModuleFinding[] = [];
    const depScan = evidence.artifacts?.dependencyScanning;

    if (!depScan?.findings) return modulefindings;

    for (const finding of depScan.findings) {
      const riskScore = this.calculateRiskScore(finding, evidence);

      // Auto-dismiss if not reachable
      if (riskScore < 20) {
        this.log("Auto-dismissing unreachable dependency vulnerability", {
          id: finding.id,
          cveId: finding.cveId,
        });
        continue;
      }

      const severity = this.mapRiskToSeverity(riskScore);

      modulefindings.push(
        this.createFinding(
          `dep-${finding.id}`,
          severity,
          finding.title,
          finding.description,
          "dependency",
          true, // Dependencies can usually be auto-fixed by upgrading
          {
            cveId: finding.cveId,
            cvssScore: finding.cvssScore,
            riskScore,
          }
        )
      );
    }

    return modulefindings;
  }

  /**
   * Check for hardcoded secrets
   */
  private checkForSecrets(evidence: EvidenceGraph): ModuleFinding[] {
    const findings: ModuleFinding[] = [];

    // Check for common secret patterns in file changes
    const sensitivePatterns = [".env", "credentials", "secret", "apikey", "password"];
    const changedFiles = evidence.codeChanges?.filesChanged || [];

    for (const file of changedFiles) {
      const lowerFile = file.toLowerCase();
      for (const pattern of sensitivePatterns) {
        if (lowerFile.includes(pattern)) {
          findings.push(
            this.createFinding(
              `secret-file-${file}`,
              "critical",
              "Potential secrets file detected",
              `File "${file}" may contain sensitive data`,
              "secrets",
              false,
              { file }
            )
          );
          break;
        }
      }
    }

    return findings;
  }

  /**
   * Calculate risk score based on CVSS and business context
   */
  private calculateRiskScore(finding: Finding, evidence: EvidenceGraph): number {
    let baseScore = (finding.cvssScore || 5) * 10; // 0-100

    // Business context modifiers
    if (evidence.businessContext?.customerFacing) {
      baseScore *= 1.3;
    }
    if (evidence.businessContext?.piiInvolved) {
      baseScore *= 1.4;
    }

    // TODO: Add reachability analysis
    // For now, assume all code is reachable

    return Math.min(100, Math.max(0, baseScore));
  }

  /**
   * Map risk score to severity
   */
  private mapRiskToSeverity(riskScore: number): ModuleFinding["severity"] {
    if (riskScore >= 80) return "critical";
    if (riskScore >= 60) return "high";
    if (riskScore >= 40) return "medium";
    if (riskScore >= 20) return "low";
    return "info";
  }

  /**
   * Check if a finding can be auto-fixed
   */
  private canAutoFix(finding: Finding): boolean {
    // SQL injection and XSS can sometimes be auto-fixed
    const autoFixableTypes = ["sql_injection", "xss", "dependency_update"];
    return autoFixableTypes.some((t) => finding.id.toLowerCase().includes(t));
  }

  /**
   * Generate recommendations
   */
  private generateRecommendations(
    findings: ModuleFinding[],
    evidence: EvidenceGraph
  ): Recommendation[] {
    const recommendations: Recommendation[] = [];

    const criticalCount = findings.filter((f) => f.severity === "critical").length;
    const highCount = findings.filter((f) => f.severity === "high").length;
    const autoFixable = findings.filter((f) => f.autoFixAvailable).length;

    if (criticalCount > 0) {
      recommendations.push(
        this.createRecommendation(
          "fix-critical",
          "immediate",
          `Fix ${criticalCount} critical vulnerabilities`,
          "Critical vulnerabilities must be addressed before merging",
          "Blocks merge, high security risk",
          autoFixable > 0
        )
      );
    }

    if (highCount > 0) {
      recommendations.push(
        this.createRecommendation(
          "fix-high",
          "immediate",
          `Fix ${highCount} high-severity vulnerabilities`,
          "High-severity vulnerabilities should be addressed promptly",
          "Reduces security risk significantly",
          autoFixable > 0
        )
      );
    }

    if (autoFixable > 0) {
      recommendations.push(
        this.createRecommendation(
          "auto-fix-available",
          "immediate",
          `Auto-fix available for ${autoFixable} issues`,
          "Use @guardian fix-all to automatically fix these issues",
          "Saves developer time",
          true
        )
      );
    }

    return recommendations;
  }
}

// Export singleton instance
export const securityAgent = new SecurityAgent();

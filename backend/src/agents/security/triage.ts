/**
 * Vulnerability Triage Engine
 * Scores and prioritizes vulnerabilities based on context and reachability
 */

import type { Finding, EvidenceGraph, TriagedFinding, ModuleFinding } from "../../types/index.js";

/**
 * Map risk score to severity level
 */
export function mapRiskToSeverity(score: number): ModuleFinding["severity"] {
  if (score >= 80) return "critical";
  if (score >= 60) return "high";
  if (score >= 40) return "medium";
  if (score >= 20) return "low";
  return "info";
}

export class VulnerabilityTriageEngine {
  /**
   * Score and triage an array of findings based on context
   */
  scoreAndTriage(findings: Finding[], evidence: EvidenceGraph): TriagedFinding[] {
    const triagedFindings: TriagedFinding[] = [];

    for (const finding of findings) {
      const triaged = this.triageFinding(finding, evidence);
      triagedFindings.push(triaged);
    }

    // Sort by riskScore descending (highest risk first)
    triagedFindings.sort((a, b) => b.riskScore - a.riskScore);

    return triagedFindings;
  }

  /**
   * Triage a single finding
   */
  private triageFinding(finding: Finding, evidence: EvidenceGraph): TriagedFinding {
    const adjustments: string[] = [];
    let riskScore = this.calculateBaseScore(finding);

    // Apply business context multipliers
    riskScore = this.applyBusinessContextModifiers(riskScore, evidence, adjustments);

    // Apply reachability analysis
    riskScore = this.applyReachabilityModifiers(riskScore, finding, adjustments);

    // Cap score between 0 and 100
    riskScore = Math.min(100, Math.max(0, Math.round(riskScore)));

    // Determine if finding should be auto-dismissed
    const dismissed = riskScore < 20;
    const dismissReason = dismissed
      ? "Low risk score after context analysis"
      : undefined;

    return {
      ...finding,
      riskScore,
      dismissed,
      dismissReason,
      adjustments,
    };
  }

  /**
   * Calculate base risk score from CVSS
   */
  private calculateBaseScore(finding: Finding): number {
    // Start with CVSS score (0-10) multiplied by 10 to get 0-100 scale
    // Default to 5.0 if no CVSS score available
    const cvss = finding.cvssScore ?? 5;
    return cvss * 10;
  }

  /**
   * Apply business context modifiers to risk score
   */
  private applyBusinessContextModifiers(
    score: number,
    evidence: EvidenceGraph,
    adjustments: string[]
  ): number {
    const ctx = evidence.businessContext;
    if (!ctx) return score;

    let modifiedScore = score;

    // Customer-facing code: +30%
    if (ctx.customerFacing) {
      modifiedScore *= 1.3;
      adjustments.push("Customer-facing code (+30%)");
    }

    // PII data involved: +40%
    if (ctx.piiInvolved) {
      modifiedScore *= 1.4;
      adjustments.push("PII data involved (+40%)");
    }

    // Payment processing: +50%
    if (ctx.labels && Array.isArray(ctx.labels)) {
      const paymentLabels = ["payments", "billing"];
      const hasPaymentLabel = ctx.labels.some((label) =>
        paymentLabels.includes(label.toLowerCase())
      );
      if (hasPaymentLabel) {
        modifiedScore *= 1.5;
        adjustments.push("Payment processing (+50%)");
      }
    }

    return modifiedScore;
  }

  /**
   * Apply reachability modifiers based on file location
   */
  private applyReachabilityModifiers(
    score: number,
    finding: Finding,
    adjustments: string[]
  ): number {
    const location = finding.location?.toLowerCase() || "";
    let modifiedScore = score;

    // Test file detection: -50%
    if (this.isTestFile(location)) {
      modifiedScore *= 0.5;
      adjustments.push("Test file only (-50%)");
    }

    // Deprecated/unused code: -40%
    if (this.isDeprecatedCode(location)) {
      modifiedScore *= 0.6;
      adjustments.push("Deprecated code (-40%)");
    }

    return modifiedScore;
  }

  /**
   * Check if location is a test file
   */
  private isTestFile(location: string): boolean {
    const testPatterns = [
      "/test/",
      "/tests/",
      "/__tests__/",
      ".test.",
      ".spec.",
      "_test.",
      "_spec.",
      "/fixtures/",
      "/mocks/",
    ];
    return testPatterns.some((pattern) => location.includes(pattern));
  }

  /**
   * Check if location is deprecated or unused code
   */
  private isDeprecatedCode(location: string): boolean {
    const deprecatedPatterns = [
      "/deprecated/",
      "/unused/",
      "/archive/",
      "/legacy/",
      "/old/",
      "/backup/",
    ];
    return deprecatedPatterns.some((pattern) => location.includes(pattern));
  }

  /**
   * Get summary statistics for triaged findings
   */
  getSummary(triagedFindings: TriagedFinding[]): {
    total: number;
    dismissed: number;
    active: number;
    bySeverity: Record<string, number>;
    averageRiskScore: number;
  } {
    const active = triagedFindings.filter((f) => !f.dismissed);
    const dismissed = triagedFindings.filter((f) => f.dismissed);

    const bySeverity: Record<string, number> = {
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      info: 0,
    };

    let totalRiskScore = 0;
    for (const finding of triagedFindings) {
      const severity = mapRiskToSeverity(finding.riskScore);
      bySeverity[severity]++;
      totalRiskScore += finding.riskScore;
    }

    return {
      total: triagedFindings.length,
      dismissed: dismissed.length,
      active: active.length,
      bySeverity,
      averageRiskScore:
        triagedFindings.length > 0
          ? Math.round(totalRiskScore / triagedFindings.length)
          : 0,
    };
  }
}

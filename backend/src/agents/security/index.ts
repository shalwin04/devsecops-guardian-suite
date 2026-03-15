/**
 * Security Guardian Agent
 * Handles vulnerability triage, reachability analysis, secret scanning, and auto-fix generation
 */

import { BaseAgent } from "../base.js";
import type {
  EvidenceGraph,
  ModuleResult,
  ModuleFinding,
  Recommendation,
  Finding,
  TriagedFinding,
  AutoFixResult,
} from "../../types/index.js";
import { VulnerabilityTriageEngine, mapRiskToSeverity } from "./triage.js";
import { SecretScanner } from "./secret-scanner.js";
import { AutoFixGenerator } from "./auto-fix.js";

export class SecurityAgent extends BaseAgent {
  private triageEngine: VulnerabilityTriageEngine;
  private secretScanner: SecretScanner;
  private autoFixGenerator: AutoFixGenerator;

  constructor() {
    super("security");
    this.triageEngine = new VulnerabilityTriageEngine();
    this.secretScanner = new SecretScanner();
    this.autoFixGenerator = new AutoFixGenerator(this.llm);
  }

  async analyze(evidence: EvidenceGraph): Promise<ModuleResult> {
    const startTime = Date.now();
    this.log("Starting security analysis", { mrId: evidence.mrId });

    const findings: ModuleFinding[] = [];
    const recommendations: Recommendation[] = [];

    // Collect all raw findings from various sources
    const rawFindings: Finding[] = this.collectRawFindings(evidence);

    // Triage all findings
    const triagedFindings = this.triageEngine.scoreAndTriage(rawFindings, evidence);
    const triageSummary = this.triageEngine.getSummary(triagedFindings);

    this.log("Triage complete", {
      total: triageSummary.total,
      dismissed: triageSummary.dismissed,
      active: triageSummary.active,
    });

    // Convert triaged findings to module findings (excluding dismissed)
    const activeTriagedFindings = triagedFindings.filter((f) => !f.dismissed);
    for (const triaged of activeTriagedFindings) {
      const moduleFinding = this.convertTriagedToModuleFinding(triaged);
      findings.push(moduleFinding);
    }

    // Run secret scanner
    const secretFindings = this.secretScanner.scan(evidence);
    findings.push(...secretFindings);

    this.log("Secret scan complete", { secretsFound: secretFindings.length });

    // Generate auto-fixes for eligible findings
    const autoFixableFindings = findings.filter((f) => f.autoFixAvailable);
    const fixes = await this.generateAutoFixes(autoFixableFindings, evidence);

    // Attach fix results to findings
    for (const finding of findings) {
      const fix = fixes.get(finding.id);
      if (fix) {
        finding.evidence = {
          ...(finding.evidence || {}),
          autoFix: fix,
        };
      }
    }

    // Sort findings by risk score (from triaged findings) or severity
    findings.sort((a, b) => {
      const aScore = (a.evidence as Record<string, unknown>)?.riskScore as number || this.getSeverityScore(a.severity);
      const bScore = (b.evidence as Record<string, unknown>)?.riskScore as number || this.getSeverityScore(b.severity);
      return bScore - aScore;
    });

    // Generate recommendations
    recommendations.push(...this.generateRecommendations(findings, evidence, triageSummary));

    const executionTime = Date.now() - startTime;
    this.log("Security analysis complete", {
      findingsCount: findings.length,
      fixesGenerated: fixes.size,
      executionTime,
    });

    return this.buildResult(findings, recommendations, executionTime);
  }

  /**
   * Collect raw findings from evidence artifacts
   */
  private collectRawFindings(evidence: EvidenceGraph): Finding[] {
    const findings: Finding[] = [];

    // SAST findings
    if (evidence.artifacts?.sast?.findings) {
      findings.push(...evidence.artifacts.sast.findings);
    }

    // DAST findings
    if (evidence.artifacts?.dast?.findings) {
      findings.push(...evidence.artifacts.dast.findings);
    }

    // Dependency scanning findings
    if (evidence.artifacts?.dependencyScanning?.findings) {
      findings.push(...evidence.artifacts.dependencyScanning.findings);
    }

    // Container scanning findings
    if (evidence.artifacts?.containerScanning?.findings) {
      findings.push(...evidence.artifacts.containerScanning.findings);
    }

    return findings;
  }

  /**
   * Convert a triaged finding to a module finding
   */
  private convertTriagedToModuleFinding(triaged: TriagedFinding): ModuleFinding {
    const severity = mapRiskToSeverity(triaged.riskScore);
    const canAutoFix = this.autoFixGenerator.canAutoFix({
      id: triaged.id,
      severity,
      title: triaged.title,
      description: triaged.description,
      category: "security",
      autoFixAvailable: false,
    });

    return {
      id: `security-${triaged.id}`,
      severity,
      title: triaged.title,
      description: triaged.description,
      category: this.categorizeVulnerability(triaged),
      autoFixAvailable: canAutoFix,
      evidence: {
        originalSeverity: triaged.severity,
        riskScore: triaged.riskScore,
        adjustments: triaged.adjustments,
        location: triaged.location,
        cveId: triaged.cveId,
        cvssScore: triaged.cvssScore,
      },
    };
  }

  /**
   * Categorize vulnerability based on finding content
   */
  private categorizeVulnerability(finding: Finding): string {
    const combined = `${finding.id} ${finding.title} ${finding.description}`.toLowerCase();

    if (combined.includes("sast") || combined.includes("static")) return "sast";
    if (combined.includes("dast") || combined.includes("dynamic")) return "dast";
    if (combined.includes("dependency") || combined.includes("package")) return "dependency";
    if (combined.includes("container") || combined.includes("docker")) return "container";
    if (combined.includes("secret") || combined.includes("credential")) return "secrets";

    return "vulnerability";
  }

  /**
   * Generate auto-fixes for findings
   */
  private async generateAutoFixes(
    findings: ModuleFinding[],
    evidence: EvidenceGraph
  ): Promise<Map<string, AutoFixResult>> {
    const fixes = new Map<string, AutoFixResult>();

    for (const finding of findings) {
      try {
        const fix = await this.autoFixGenerator.generateFix(finding, evidence);
        fixes.set(finding.id, fix);
      } catch (error) {
        this.log("Failed to generate fix", {
          findingId: finding.id,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    return fixes;
  }

  /**
   * Get numeric score for severity
   */
  private getSeverityScore(severity: ModuleFinding["severity"]): number {
    const scores: Record<ModuleFinding["severity"], number> = {
      critical: 100,
      high: 75,
      medium: 50,
      low: 25,
      info: 10,
    };
    return scores[severity];
  }

  /**
   * Generate recommendations based on findings
   */
  private generateRecommendations(
    findings: ModuleFinding[],
    evidence: EvidenceGraph,
    triageSummary: {
      total: number;
      dismissed: number;
      active: number;
      bySeverity: Record<string, number>;
      averageRiskScore: number;
    }
  ): Recommendation[] {
    const recommendations: Recommendation[] = [];

    const criticalCount = findings.filter((f) => f.severity === "critical").length;
    const highCount = findings.filter((f) => f.severity === "high").length;
    const secretCount = findings.filter((f) => f.category === "secrets").length;
    const autoFixable = findings.filter((f) => f.autoFixAvailable).length;
    const dependencyCount = findings.filter((f) => f.category === "dependency").length;

    // Critical vulnerabilities
    if (criticalCount > 0) {
      recommendations.push(
        this.createRecommendation(
          "fix-critical",
          "immediate",
          `Fix ${criticalCount} critical vulnerabilit${criticalCount === 1 ? "y" : "ies"}`,
          "Critical vulnerabilities must be addressed before merging. These pose the highest security risk.",
          "Blocks merge, high security risk",
          autoFixable > 0
        )
      );
    }

    // High severity vulnerabilities
    if (highCount > 0) {
      recommendations.push(
        this.createRecommendation(
          "fix-high",
          "immediate",
          `Fix ${highCount} high-severity vulnerabilit${highCount === 1 ? "y" : "ies"}`,
          "High-severity vulnerabilities should be addressed promptly to reduce security risk.",
          "Reduces security risk significantly",
          autoFixable > 0
        )
      );
    }

    // Secrets detected
    if (secretCount > 0) {
      recommendations.push(
        this.createRecommendation(
          "remove-secrets",
          "immediate",
          `Remove ${secretCount} hardcoded secret${secretCount === 1 ? "" : "s"}`,
          "Secrets should never be committed to version control. Move to environment variables or a secrets manager.",
          "Critical security issue",
          true
        )
      );
    }

    // Dependency vulnerabilities
    if (dependencyCount > 0) {
      recommendations.push(
        this.createRecommendation(
          "update-dependencies",
          "immediate",
          `Update ${dependencyCount} vulnerable dependenc${dependencyCount === 1 ? "y" : "ies"}`,
          "Run 'npm audit fix' or update specific packages to patched versions.",
          "Reduces attack surface",
          true
        )
      );
    }

    // Auto-fix available
    if (autoFixable > 0) {
      recommendations.push(
        this.createRecommendation(
          "auto-fix-available",
          "immediate",
          `Auto-fix available for ${autoFixable} issue${autoFixable === 1 ? "" : "s"}`,
          "Use @guardian fix-all command to automatically apply available fixes.",
          "Saves developer time",
          true
        )
      );
    }

    // Dismissed findings info
    if (triageSummary.dismissed > 0) {
      recommendations.push(
        this.createRecommendation(
          "dismissed-info",
          "long-term",
          `${triageSummary.dismissed} low-risk finding${triageSummary.dismissed === 1 ? "" : "s"} auto-dismissed`,
          "These findings were automatically dismissed due to low risk scores based on context analysis (test files, deprecated code, etc.).",
          "Informational only",
          false
        )
      );
    }

    // Business context warning
    if (evidence.businessContext?.customerFacing && evidence.businessContext?.piiInvolved) {
      recommendations.push(
        this.createRecommendation(
          "high-risk-context",
          "immediate",
          "High-risk business context detected",
          "This code is customer-facing and handles PII. Extra scrutiny is required for all security findings.",
          "Elevated risk profile",
          false
        )
      );
    }

    return recommendations;
  }
}

// Export singleton instance
export const securityAgent = new SecurityAgent();

// Re-export components for external use
export { VulnerabilityTriageEngine, mapRiskToSeverity } from "./triage.js";
export { SecretScanner } from "./secret-scanner.js";
export { AutoFixGenerator } from "./auto-fix.js";

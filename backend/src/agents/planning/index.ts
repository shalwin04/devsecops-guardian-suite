/**
 * Planning Guardian Agent
 * Handles sprint planning, scope validation, and issue quality
 */

import { BaseAgent } from "../base.js";
import type { EvidenceGraph, ModuleResult, ModuleFinding, Recommendation } from "../../types/index.js";

export class PlanningAgent extends BaseAgent {
  constructor() {
    super("planning");
  }

  async analyze(evidence: EvidenceGraph): Promise<ModuleResult> {
    const startTime = Date.now();
    this.log("Starting planning analysis", { mrId: evidence.mrId });

    const findings: ModuleFinding[] = [];
    const recommendations: Recommendation[] = [];

    // Check for scope creep
    const scopeFindings = this.detectScopeCreep(evidence);
    findings.push(...scopeFindings);

    // Validate labels and metadata
    const metadataFindings = this.validateMetadata(evidence);
    findings.push(...metadataFindings);

    // Generate recommendations
    recommendations.push(...this.generateRecommendations(findings, evidence));

    const executionTime = Date.now() - startTime;
    this.log("Planning analysis complete", {
      findingsCount: findings.length,
      executionTime,
    });

    return this.buildResult(findings, recommendations, executionTime);
  }

  /**
   * Detect scope creep in MR
   */
  private detectScopeCreep(evidence: EvidenceGraph): ModuleFinding[] {
    const findings: ModuleFinding[] = [];

    // Check if MR touches too many files
    const filesChanged = evidence.codeChanges?.filesChanged?.length || 0;
    if (filesChanged > 20) {
      findings.push(
        this.createFinding(
          "large-mr",
          "medium",
          "Large MR detected",
          `This MR changes ${filesChanged} files. Consider splitting into smaller MRs.`,
          "scope",
          false,
          { filesChanged }
        )
      );
    }

    // Check lines changed
    const linesChanged = (evidence.codeChanges?.additions || 0) + (evidence.codeChanges?.deletions || 0);
    if (linesChanged > 500) {
      findings.push(
        this.createFinding(
          "many-changes",
          "low",
          "Many lines changed",
          `This MR has ${linesChanged} line changes. Large changes are harder to review.`,
          "scope",
          false,
          { linesChanged }
        )
      );
    }

    return findings;
  }

  /**
   * Validate MR metadata
   */
  private validateMetadata(evidence: EvidenceGraph): ModuleFinding[] {
    const findings: ModuleFinding[] = [];
    const { businessContext } = evidence;

    // Check for labels
    if (!businessContext?.labels || businessContext.labels.length === 0) {
      findings.push(
        this.createFinding(
          "no-labels",
          "low",
          "No labels assigned",
          "Adding labels helps with categorization and tracking",
          "metadata"
        )
      );
    }

    // Check for milestone
    if (!businessContext?.milestone) {
      findings.push(
        this.createFinding(
          "no-milestone",
          "info",
          "No milestone assigned",
          "Consider assigning a milestone for better sprint tracking",
          "metadata"
        )
      );
    }

    return findings;
  }

  /**
   * Generate recommendations
   */
  private generateRecommendations(
    findings: ModuleFinding[],
    evidence: EvidenceGraph
  ): Recommendation[] {
    const recommendations: Recommendation[] = [];

    if (findings.some((f) => f.id.includes("large-mr"))) {
      recommendations.push(
        this.createRecommendation(
          "split-mr",
          "short-term",
          "Consider splitting this MR",
          "Large MRs are harder to review and more likely to introduce bugs",
          "Improves review quality and reduces risk",
          false
        )
      );
    }

    return recommendations;
  }
}

// Export singleton instance
export const planningAgent = new PlanningAgent();

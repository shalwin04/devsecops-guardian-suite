/**
 * Auto-Fix Generator
 * Generates automated fixes for security vulnerabilities using LLM
 */

import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { HumanMessage } from "@langchain/core/messages";
import type { ModuleFinding, EvidenceGraph, AutoFixResult } from "../../types/index.js";
import { logger } from "../../utils/logger.js";

/**
 * Vulnerability types that can be auto-fixed
 */
type FixableVulnerabilityType =
  | "sql_injection"
  | "xss"
  | "hardcoded_secret"
  | "dependency_vulnerability"
  | "other";

export class AutoFixGenerator {
  private llm: BaseChatModel;
  private llmAvailable: boolean = true;
  private llmFailureCount: number = 0;
  private readonly maxLlmFailures: number = 3;

  constructor(llm: BaseChatModel) {
    this.llm = llm;
  }

  /**
   * Generate a fix for a finding
   */
  async generateFix(
    finding: ModuleFinding,
    evidence: EvidenceGraph
  ): Promise<AutoFixResult> {
    const vulnerabilityType = this.classifyVulnerability(finding);

    // Handle dependency vulnerabilities without LLM (static fix)
    if (vulnerabilityType === "dependency_vulnerability") {
      return this.generateDependencyFix(finding);
    }

    // Skip LLM if it has failed too many times (use fallback directly)
    if (!this.llmAvailable || this.llmFailureCount >= this.maxLlmFailures) {
      return this.createFallbackFix(finding, vulnerabilityType);
    }

    // Use LLM for code-level fixes
    try {
      const result = await this.generateLLMFix(finding, vulnerabilityType);
      // Reset failure count on success
      this.llmFailureCount = 0;
      return result;
    } catch (error) {
      this.llmFailureCount++;
      const errorMessage = error instanceof Error ? error.message : String(error);

      if (this.llmFailureCount >= this.maxLlmFailures) {
        logger.warn(`LLM fix generation failed ${this.llmFailureCount} times, switching to fallback mode. Error: ${errorMessage}`);
        this.llmAvailable = false;
      }

      return this.createFallbackFix(finding, vulnerabilityType);
    }
  }

  /**
   * Classify the vulnerability type based on finding
   */
  private classifyVulnerability(finding: ModuleFinding): FixableVulnerabilityType {
    const idLower = finding.id.toLowerCase();
    const titleLower = finding.title.toLowerCase();
    const descLower = finding.description.toLowerCase();
    const combined = `${idLower} ${titleLower} ${descLower}`;

    if (combined.includes("sql") && combined.includes("injection")) {
      return "sql_injection";
    }

    if (
      combined.includes("xss") ||
      combined.includes("cross-site scripting") ||
      combined.includes("cross site scripting")
    ) {
      return "xss";
    }

    if (
      combined.includes("secret") ||
      combined.includes("hardcoded") ||
      combined.includes("password") ||
      combined.includes("api key") ||
      combined.includes("apikey") ||
      combined.includes("private key")
    ) {
      return "hardcoded_secret";
    }

    if (
      combined.includes("dependency") ||
      combined.includes("vulnerable package") ||
      combined.includes("cve-")
    ) {
      return "dependency_vulnerability";
    }

    return "other";
  }

  /**
   * Generate fix for dependency vulnerabilities (no LLM needed)
   */
  private generateDependencyFix(finding: ModuleFinding): AutoFixResult {
    // Extract package name from finding if available
    let packageName = "affected-package";
    const evidence = finding.evidence as Record<string, unknown> | undefined;

    if (evidence?.packageName) {
      packageName = String(evidence.packageName);
    } else {
      // Try to extract from title or description
      const match = finding.title.match(/in\s+([a-zA-Z0-9@/_-]+)/);
      if (match) {
        packageName = match[1];
      }
    }

    return {
      findingId: finding.id,
      fixType: "dependency_update",
      description: `Update vulnerable dependency: ${packageName}`,
      command: `npm update ${packageName}`,
      explanation:
        "Update the package to the latest version which includes security patches. Run 'npm audit fix' for automatic updates of all vulnerable dependencies.",
    };
  }

  /**
   * Generate fix using LLM
   */
  private async generateLLMFix(
    finding: ModuleFinding,
    vulnerabilityType: FixableVulnerabilityType
  ): Promise<AutoFixResult> {
    const prompt = this.buildLLMPrompt(finding, vulnerabilityType);

    const response = await this.llm.invoke([new HumanMessage(prompt)]);
    const responseText = typeof response.content === "string"
      ? response.content
      : JSON.stringify(response.content);

    // Try to parse JSON response
    const parsed = this.parseJSONResponse(responseText);

    return {
      findingId: finding.id,
      fixType: vulnerabilityType,
      description: `Fix for ${vulnerabilityType.replace(/_/g, " ")}`,
      suggestedCode: parsed.suggestedCode,
      explanation: parsed.explanation || `Fix generated for ${vulnerabilityType}`,
    };
  }

  /**
   * Build LLM prompt for code fix generation
   */
  private buildLLMPrompt(
    finding: ModuleFinding,
    vulnerabilityType: FixableVulnerabilityType
  ): string {
    const location = (finding.evidence as Record<string, unknown>)?.location || "unknown";

    return `You are a security engineer. A ${vulnerabilityType.replace(/_/g, " ")} vulnerability was found.
Description: ${finding.description}
Location: ${location}
Generate a concise code fix. Return ONLY a JSON object with fields: suggestedCode (the fixed code snippet), explanation (one sentence why this fixes it).
Do not include markdown, only raw JSON.`;
  }

  /**
   * Parse JSON response from LLM
   */
  private parseJSONResponse(response: string): {
    suggestedCode?: string;
    explanation?: string;
  } {
    try {
      // Try to extract JSON from response
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          suggestedCode: parsed.suggestedCode,
          explanation: parsed.explanation,
        };
      }
    } catch (error) {
      logger.warn("Failed to parse LLM JSON response:", { error });
    }

    // Return response as explanation if JSON parsing fails
    return {
      explanation: response.substring(0, 500),
    };
  }

  /**
   * Create a fallback fix when LLM fails
   */
  private createFallbackFix(
    finding: ModuleFinding,
    vulnerabilityType: FixableVulnerabilityType
  ): AutoFixResult {
    const fallbackExplanations: Record<FixableVulnerabilityType, string> = {
      sql_injection:
        "Use parameterized queries or prepared statements instead of string concatenation. " +
        "Example: db.query('SELECT * FROM users WHERE id = ?', [userId])",
      xss:
        "Sanitize and encode output before rendering in HTML. " +
        "Use established libraries like DOMPurify or framework built-in sanitization.",
      hardcoded_secret:
        "Move the secret to an environment variable and access via process.env.VARIABLE_NAME. " +
        "Example: const apiKey = process.env.API_KEY",
      dependency_vulnerability:
        "Update the affected package to the latest patched version using npm update.",
      other:
        "Review the vulnerability and apply appropriate security measures based on the specific issue.",
    };

    const fallbackCode: Record<FixableVulnerabilityType, string | undefined> = {
      sql_injection: `// Before (vulnerable):
// db.query("SELECT * FROM users WHERE id = " + userId);

// After (secure):
db.query("SELECT * FROM users WHERE id = ?", [userId]);`,
      xss: `// Before (vulnerable):
// element.innerHTML = userInput;

// After (secure):
element.textContent = userInput;
// Or use a sanitization library:
// element.innerHTML = DOMPurify.sanitize(userInput);`,
      hardcoded_secret: `// Before (vulnerable):
// const apiKey = "sk_live_abc123...";

// After (secure):
const apiKey = process.env.API_KEY;
// Add to .env file: API_KEY=sk_live_abc123...
// Add .env to .gitignore`,
      dependency_vulnerability: undefined,
      other: undefined,
    };

    return {
      findingId: finding.id,
      fixType: vulnerabilityType,
      description: `Suggested fix for ${vulnerabilityType.replace(/_/g, " ")}`,
      suggestedCode: fallbackCode[vulnerabilityType],
      explanation: fallbackExplanations[vulnerabilityType],
    };
  }

  /**
   * Generate fixes for multiple findings
   */
  async generateFixes(
    findings: ModuleFinding[],
    evidence: EvidenceGraph
  ): Promise<Map<string, AutoFixResult>> {
    const fixes = new Map<string, AutoFixResult>();

    for (const finding of findings) {
      if (finding.autoFixAvailable) {
        try {
          const fix = await this.generateFix(finding, evidence);
          fixes.set(finding.id, fix);
        } catch (error) {
          logger.error("Failed to generate fix:", { error, findingId: finding.id });
        }
      }
    }

    return fixes;
  }

  /**
   * Check if a finding type can be auto-fixed
   */
  canAutoFix(finding: ModuleFinding): boolean {
    const vulnerabilityType = this.classifyVulnerability(finding);
    const fixableTypes: FixableVulnerabilityType[] = [
      "sql_injection",
      "xss",
      "hardcoded_secret",
      "dependency_vulnerability",
    ];
    return fixableTypes.includes(vulnerabilityType);
  }
}

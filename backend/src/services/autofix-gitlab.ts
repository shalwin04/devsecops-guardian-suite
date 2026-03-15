/**
 * GitLab Auto-Fix Service
 * Applies security fixes directly to GitLab repositories
 */

import { config } from "../utils/config.js";
import { logger } from "../utils/logger.js";
import type { ModuleFinding, AutoFixResult } from "../types/index.js";

interface GitLabFile {
  file_path: string;
  content: string;
  encoding: string;
}

interface FixApplication {
  findingId: string;
  filePath: string;
  applied: boolean;
  commitSha?: string;
  error?: string;
}

interface ApplyFixesResult {
  success: boolean;
  branch: string;
  commitUrl?: string;
  fixesApplied: FixApplication[];
  mrUrl?: string;
}

export class GitLabAutoFixService {
  private baseUrl: string;
  private token: string;

  constructor() {
    this.baseUrl = config.gitlab.url;
    this.token = config.gitlab.token;
  }

  private getHeaders(): HeadersInit {
    return {
      "PRIVATE-TOKEN": this.token,
      "Content-Type": "application/json",
    };
  }

  /**
   * Apply multiple fixes to a GitLab repository
   */
  async applyFixes(
    projectId: number | string,
    sourceBranch: string,
    findings: ModuleFinding[],
    options: {
      createNewBranch?: boolean;
      branchName?: string;
      createMR?: boolean;
      mrTitle?: string;
    } = {}
  ): Promise<ApplyFixesResult> {
    const {
      createNewBranch = true,
      branchName = `guardian-autofix-${Date.now()}`,
      createMR = true,
      mrTitle = "🛡️ Guardian Suite: Security Auto-Fixes",
    } = options;

    const fixesApplied: FixApplication[] = [];
    let targetBranch = sourceBranch;

    try {
      // Create new branch if requested
      if (createNewBranch) {
        await this.createBranch(projectId, branchName, sourceBranch);
        targetBranch = branchName;
        logger.info(`Created fix branch: ${branchName}`);
      }

      // Group fixes by file path
      const fixesByFile = this.groupFixesByFile(findings);

      // Apply fixes file by file
      for (const [filePath, fileFindings] of Object.entries(fixesByFile)) {
        try {
          const result = await this.applyFixesToFile(
            projectId,
            targetBranch,
            filePath,
            fileFindings
          );
          fixesApplied.push(...result);
        } catch (error) {
          logger.error(`Failed to apply fixes to ${filePath}:`, { error });
          fixesApplied.push({
            findingId: fileFindings[0]?.id || "unknown",
            filePath,
            applied: false,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }

      // Create MR if requested
      let mrUrl: string | undefined;
      if (createMR && createNewBranch) {
        const appliedCount = fixesApplied.filter((f) => f.applied).length;
        if (appliedCount > 0) {
          mrUrl = await this.createMergeRequest(
            projectId,
            targetBranch,
            sourceBranch,
            mrTitle,
            this.generateMRDescription(fixesApplied)
          );
        }
      }

      const lastCommit = fixesApplied.find((f) => f.commitSha)?.commitSha;

      return {
        success: fixesApplied.some((f) => f.applied),
        branch: targetBranch,
        commitUrl: lastCommit
          ? `${this.baseUrl}/${projectId}/-/commit/${lastCommit}`
          : undefined,
        fixesApplied,
        mrUrl,
      };
    } catch (error) {
      logger.error("Failed to apply fixes:", { error });
      return {
        success: false,
        branch: targetBranch,
        fixesApplied,
      };
    }
  }

  /**
   * Apply a single fix
   */
  async applySingleFix(
    projectId: number | string,
    branch: string,
    finding: ModuleFinding,
    fix: AutoFixResult
  ): Promise<FixApplication> {
    const filePath = this.extractFilePath(finding);

    if (!filePath) {
      return {
        findingId: finding.id,
        filePath: "unknown",
        applied: false,
        error: "Could not determine file path from finding",
      };
    }

    try {
      // Get current file content
      const currentContent = await this.getFileContent(projectId, filePath, branch);

      // Apply the fix
      const newContent = this.applyFixToContent(currentContent, finding, fix);

      if (newContent === currentContent) {
        return {
          findingId: finding.id,
          filePath,
          applied: false,
          error: "No changes detected after applying fix",
        };
      }

      // Commit the fix
      const commitMessage = `🛡️ Fix: ${finding.title}\n\n${fix.explanation}\n\nApplied by DevSecOps Guardian Suite`;
      const commitSha = await this.updateFile(
        projectId,
        branch,
        filePath,
        newContent,
        commitMessage
      );

      return {
        findingId: finding.id,
        filePath,
        applied: true,
        commitSha,
      };
    } catch (error) {
      return {
        findingId: finding.id,
        filePath,
        applied: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Get file content from GitLab
   */
  private async getFileContent(
    projectId: number | string,
    filePath: string,
    branch: string
  ): Promise<string> {
    const encodedPath = encodeURIComponent(filePath);
    const url = `${this.baseUrl}/api/v4/projects/${encodeURIComponent(projectId)}/repository/files/${encodedPath}?ref=${branch}`;

    const response = await fetch(url, { headers: this.getHeaders() });

    if (!response.ok) {
      throw new Error(`Failed to get file: ${response.status}`);
    }

    const data = (await response.json()) as GitLabFile;
    return Buffer.from(data.content, "base64").toString("utf-8");
  }

  /**
   * Update file in GitLab
   */
  private async updateFile(
    projectId: number | string,
    branch: string,
    filePath: string,
    content: string,
    commitMessage: string
  ): Promise<string> {
    const encodedPath = encodeURIComponent(filePath);
    const url = `${this.baseUrl}/api/v4/projects/${encodeURIComponent(projectId)}/repository/files/${encodedPath}`;

    const response = await fetch(url, {
      method: "PUT",
      headers: this.getHeaders(),
      body: JSON.stringify({
        branch,
        content,
        commit_message: commitMessage,
        encoding: "text",
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to update file: ${response.status} - ${error}`);
    }

    const data = (await response.json()) as { commit_id: string };
    return data.commit_id;
  }

  /**
   * Create a new branch
   */
  private async createBranch(
    projectId: number | string,
    branchName: string,
    ref: string
  ): Promise<void> {
    const url = `${this.baseUrl}/api/v4/projects/${encodeURIComponent(projectId)}/repository/branches`;

    const response = await fetch(url, {
      method: "POST",
      headers: this.getHeaders(),
      body: JSON.stringify({
        branch: branchName,
        ref,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to create branch: ${response.status} - ${error}`);
    }
  }

  /**
   * Create a merge request
   */
  private async createMergeRequest(
    projectId: number | string,
    sourceBranch: string,
    targetBranch: string,
    title: string,
    description: string
  ): Promise<string> {
    const url = `${this.baseUrl}/api/v4/projects/${encodeURIComponent(projectId)}/merge_requests`;

    const response = await fetch(url, {
      method: "POST",
      headers: this.getHeaders(),
      body: JSON.stringify({
        source_branch: sourceBranch,
        target_branch: targetBranch,
        title,
        description,
        remove_source_branch: true,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to create MR: ${response.status} - ${error}`);
    }

    const data = (await response.json()) as { web_url: string };
    return data.web_url;
  }

  /**
   * Group findings by their file path
   */
  private groupFixesByFile(findings: ModuleFinding[]): Record<string, ModuleFinding[]> {
    const grouped: Record<string, ModuleFinding[]> = {};

    for (const finding of findings) {
      if (!finding.autoFixAvailable) continue;

      const filePath = this.extractFilePath(finding);
      if (!filePath) continue;

      if (!grouped[filePath]) {
        grouped[filePath] = [];
      }
      grouped[filePath].push(finding);
    }

    return grouped;
  }

  /**
   * Apply fixes to a single file
   */
  private async applyFixesToFile(
    projectId: number | string,
    branch: string,
    filePath: string,
    findings: ModuleFinding[]
  ): Promise<FixApplication[]> {
    const results: FixApplication[] = [];

    // Get current content
    let content = await this.getFileContent(projectId, filePath, branch);
    let hasChanges = false;

    for (const finding of findings) {
      const fix = finding.evidence?.autoFix as AutoFixResult | undefined;
      if (!fix || !fix.suggestedCode) {
        results.push({
          findingId: finding.id,
          filePath,
          applied: false,
          error: "No suggested code available",
        });
        continue;
      }

      const newContent = this.applyFixToContent(content, finding, fix);
      if (newContent !== content) {
        content = newContent;
        hasChanges = true;
        results.push({
          findingId: finding.id,
          filePath,
          applied: true,
        });
      } else {
        results.push({
          findingId: finding.id,
          filePath,
          applied: false,
          error: "Could not apply fix - pattern not found",
        });
      }
    }

    // Commit all changes to this file at once
    if (hasChanges) {
      const commitMessage = `🛡️ Security fixes for ${filePath}\n\nFixed ${results.filter((r) => r.applied).length} issue(s)\n\nApplied by DevSecOps Guardian Suite`;
      const commitSha = await this.updateFile(projectId, branch, filePath, content, commitMessage);

      // Update all successful fixes with commit SHA
      for (const result of results) {
        if (result.applied) {
          result.commitSha = commitSha;
        }
      }
    }

    return results;
  }

  /**
   * Apply fix to content based on fix type
   */
  private applyFixToContent(
    content: string,
    finding: ModuleFinding,
    fix: AutoFixResult
  ): string {
    // For hardcoded secrets - replace with environment variable
    if (fix.fixType === "hardcoded_secret") {
      return this.fixHardcodedSecret(content, finding);
    }

    // For SQL injection - we'd need more context
    // For now, just log that manual intervention is needed
    if (fix.fixType === "sql_injection" && fix.suggestedCode) {
      // Try to find and replace the vulnerable pattern
      // This is simplified - real implementation would need AST parsing
      return content;
    }

    return content;
  }

  /**
   * Fix hardcoded secrets by replacing with environment variables
   */
  private fixHardcodedSecret(content: string, finding: ModuleFinding): string {
    let result = content;

    // Common secret patterns and their env var replacements
    const patterns: Array<{ pattern: RegExp; replacement: string }> = [
      // API keys
      {
        pattern: /(const|let|var)\s+(\w*[Aa]pi[Kk]ey\w*)\s*=\s*["'][^"']+["']/g,
        replacement: "$1 $2 = process.env.$2",
      },
      // Passwords
      {
        pattern: /(const|let|var)\s+(\w*[Pp]assword\w*)\s*=\s*["'][^"']+["']/g,
        replacement: "$1 $2 = process.env.$2",
      },
      // Secrets
      {
        pattern: /(const|let|var)\s+(\w*[Ss]ecret\w*)\s*=\s*["'][^"']+["']/g,
        replacement: "$1 $2 = process.env.$2",
      },
      // Tokens
      {
        pattern: /(const|let|var)\s+(\w*[Tt]oken\w*)\s*=\s*["'][^"']+["']/g,
        replacement: "$1 $2 = process.env.$2",
      },
      // Stripe keys
      {
        pattern: /["']sk_live_[A-Za-z0-9]+["']/g,
        replacement: "process.env.STRIPE_SECRET_KEY",
      },
      // AWS keys
      {
        pattern: /["']AKIA[0-9A-Z]{16}["']/g,
        replacement: "process.env.AWS_ACCESS_KEY_ID",
      },
      // GitHub tokens
      {
        pattern: /["']ghp_[A-Za-z0-9]{36}["']/g,
        replacement: "process.env.GITHUB_TOKEN",
      },
    ];

    for (const { pattern, replacement } of patterns) {
      result = result.replace(pattern, replacement);
    }

    return result;
  }

  /**
   * Extract file path from finding
   */
  private extractFilePath(finding: ModuleFinding): string | null {
    // Check evidence for location
    const evidence = finding.evidence as Record<string, unknown> | undefined;
    if (evidence?.location) {
      const location = String(evidence.location);
      // Remove line number if present (e.g., "src/api/users.ts:45" -> "src/api/users.ts")
      return location.split(":")[0];
    }

    // Check evidence for file
    if (evidence?.file) {
      return String(evidence.file);
    }

    return null;
  }

  /**
   * Generate MR description for fixes
   */
  private generateMRDescription(fixes: FixApplication[]): string {
    const applied = fixes.filter((f) => f.applied);
    const failed = fixes.filter((f) => !f.applied);

    let description = `## 🛡️ DevSecOps Guardian Suite - Auto-Fix\n\n`;
    description += `This MR contains automated security fixes.\n\n`;

    if (applied.length > 0) {
      description += `### ✅ Applied Fixes (${applied.length})\n\n`;
      for (const fix of applied) {
        description += `- \`${fix.filePath}\` - ${fix.findingId}\n`;
      }
      description += "\n";
    }

    if (failed.length > 0) {
      description += `### ⚠️ Manual Review Required (${failed.length})\n\n`;
      description += `The following issues could not be auto-fixed:\n\n`;
      for (const fix of failed) {
        description += `- \`${fix.filePath}\` - ${fix.findingId}: ${fix.error}\n`;
      }
      description += "\n";
    }

    description += `---\n`;
    description += `_Generated by DevSecOps Guardian Suite_\n`;

    return description;
  }
}

export const gitlabAutoFixService = new GitLabAutoFixService();

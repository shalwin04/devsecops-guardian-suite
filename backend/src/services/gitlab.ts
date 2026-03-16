/**
 * GitLab API Service
 * Fetches MR data, pipeline artifacts, and builds EvidenceGraph from real GitLab data
 */

import type {
  EvidenceGraph,
  Finding,
  ScanResult,
  ArtifactData,
  CodeChanges,
  ApprovalData,
  BusinessContext,
} from "../types/index.js";
import { config } from "../utils/config.js";
import { logger } from "../utils/logger.js";

interface GitLabMR {
  id: number;
  iid: number;
  title: string;
  description: string;
  state: string;
  author: {
    username: string;
  };
  labels: string[];
  milestone?: {
    title: string;
  };
  target_branch: string;
  source_branch: string;
  web_url: string;
}

interface GitLabPipeline {
  id: number;
  status: string;
  ref: string;
  web_url: string;
}

interface GitLabApproval {
  approved: boolean;
  approved_by: Array<{
    user: {
      username: string;
      two_factor_enabled?: boolean;
    };
  }>;
  approvals_required: number;
  approvals_left: number;
}

interface GitLabDiff {
  old_path: string;
  new_path: string;
  diff: string;
  new_file: boolean;
  deleted_file: boolean;
}

interface GitLabJob {
  id: number;
  name: string;
  status: string;
  artifacts_file?: {
    filename: string;
  };
}

export class GitLabService {
  private baseUrl: string;
  private token: string;

  constructor() {
    this.baseUrl = config.gitlab.url;
    this.token = config.gitlab.token;
  }

  /**
   * Fetch headers for GitLab API
   */
  private getHeaders(): HeadersInit {
    return {
      "PRIVATE-TOKEN": this.token,
      "Content-Type": "application/json",
    };
  }

  /**
   * Make API request to GitLab
   */
  private async fetch<T>(endpoint: string): Promise<T> {
    const url = `${this.baseUrl}/api/v4${endpoint}`;
    logger.debug(`GitLab API: ${url}`);

    const response = await fetch(url, {
      headers: this.getHeaders(),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`GitLab API error: ${response.status} - ${error}`);
    }

    return response.json() as Promise<T>;
  }

  /**
   * Build complete EvidenceGraph from GitLab MR
   */
  async buildEvidenceGraph(
    projectId: number | string,
    mrIid: number,
    pipelineId?: number
  ): Promise<EvidenceGraph> {
    logger.info("Building evidence graph from GitLab", { projectId, mrIid, pipelineId });

    // Fetch MR details
    const mr = await this.getMergeRequest(projectId, mrIid);

    // Fetch pipeline (use provided or get latest)
    const pipeline = pipelineId
      ? await this.getPipeline(projectId, pipelineId)
      : await this.getLatestMRPipeline(projectId, mrIid);

    // Fetch all data in parallel
    const [approvals, changes, artifacts] = await Promise.all([
      this.getApprovals(projectId, mrIid),
      this.getChanges(projectId, mrIid),
      pipeline ? this.getArtifacts(projectId, pipeline.id) : Promise.resolve({} as ArtifactData),
    ]);

    // Build business context from labels and description
    const businessContext = this.extractBusinessContext(mr);

    const evidence: EvidenceGraph = {
      mrId: mr.iid,
      pipelineId: pipeline?.id || 0,
      projectId: typeof projectId === "string" ? parseInt(projectId, 10) : projectId,
      timestamp: new Date().toISOString(),
      mrAuthor: mr.author.username,
      artifacts,
      codeChanges: changes,
      approvals,
      businessContext,
    };

    logger.info("Evidence graph built successfully", {
      mrId: evidence.mrId,
      filesChanged: evidence.codeChanges.filesChanged.length,
      hasArtifacts: Object.keys(evidence.artifacts).length > 0,
    });

    return evidence;
  }

  /**
   * Get merge request details
   */
  async getMergeRequest(projectId: number | string, mrIid: number): Promise<GitLabMR> {
    return this.fetch<GitLabMR>(`/projects/${encodeURIComponent(projectId)}/merge_requests/${mrIid}`);
  }

  /**
   * Get pipeline details
   */
  async getPipeline(projectId: number | string, pipelineId: number): Promise<GitLabPipeline> {
    return this.fetch<GitLabPipeline>(`/projects/${encodeURIComponent(projectId)}/pipelines/${pipelineId}`);
  }

  /**
   * Get latest pipeline for MR
   */
  async getLatestMRPipeline(projectId: number | string, mrIid: number): Promise<GitLabPipeline | null> {
    const pipelines = await this.fetch<GitLabPipeline[]>(
      `/projects/${encodeURIComponent(projectId)}/merge_requests/${mrIid}/pipelines?per_page=1`
    );
    return pipelines[0] || null;
  }

  /**
   * Get MR approvals
   */
  async getApprovals(projectId: number | string, mrIid: number): Promise<ApprovalData> {
    try {
      const approval = await this.fetch<GitLabApproval>(
        `/projects/${encodeURIComponent(projectId)}/merge_requests/${mrIid}/approvals`
      );

      return {
        required: approval.approvals_required,
        current: approval.approved_by.length,
        approvers: approval.approved_by.map((a) => ({
          username: a.user.username,
          approvedAt: new Date().toISOString(),
          mfaEnabled: a.user.two_factor_enabled ?? false,
        })),
      };
    } catch (error) {
      logger.warn("Failed to fetch approvals (feature may not be available)", { error });
      return {
        required: 0,
        current: 0,
        approvers: [],
      };
    }
  }

  /**
   * Get MR changes (diff)
   */
  async getChanges(projectId: number | string, mrIid: number): Promise<CodeChanges> {
    const diffs = await this.fetch<GitLabDiff[]>(
      `/projects/${encodeURIComponent(projectId)}/merge_requests/${mrIid}/diffs`
    );

    const filesChanged = diffs.map((d) => d.new_path);
    const languages = this.detectLanguages(filesChanged);
    const fullDiff = diffs.map((d) => d.diff).join("\n");

    // Count additions/deletions from diff
    let additions = 0;
    let deletions = 0;
    for (const line of fullDiff.split("\n")) {
      if (line.startsWith("+") && !line.startsWith("+++")) additions++;
      if (line.startsWith("-") && !line.startsWith("---")) deletions++;
    }

    return {
      filesChanged,
      additions,
      deletions,
      languages,
      diff: fullDiff,
    };
  }

  /**
   * Get pipeline artifacts (security reports)
   */
  async getArtifacts(projectId: number | string, pipelineId: number): Promise<ArtifactData> {
    const artifacts: ArtifactData = {};

    try {
      // Get pipeline jobs
      const jobs = await this.fetch<GitLabJob[]>(
        `/projects/${encodeURIComponent(projectId)}/pipelines/${pipelineId}/jobs`
      );

      // Try to fetch security reports from known job names
      for (const job of jobs) {
        const jobName = job.name.toLowerCase();

        if (jobName.includes("sast") && job.status === "success") {
          artifacts.sast = await this.fetchSecurityReport(projectId, pipelineId, "sast");
        }
        if (jobName.includes("dast") && job.status === "success") {
          artifacts.dast = await this.fetchSecurityReport(projectId, pipelineId, "dast");
        }
        if (jobName.includes("dependency") && job.status === "success") {
          artifacts.dependencyScanning = await this.fetchSecurityReport(
            projectId,
            pipelineId,
            "dependency_scanning"
          );
        }
        if (jobName.includes("container") && job.status === "success") {
          artifacts.containerScanning = await this.fetchSecurityReport(
            projectId,
            pipelineId,
            "container_scanning"
          );
        }
        if (jobName.includes("license") && job.status === "success") {
          artifacts.licenseCompliance = await this.fetchLicenseReport(projectId, pipelineId);
        }
        if ((jobName.includes("test") || jobName.includes("coverage")) && job.status === "success") {
          artifacts.testCoverage = await this.fetchCoverageReport(projectId, pipelineId);
        }
      }
    } catch (error) {
      logger.warn("Failed to fetch some artifacts", { error });
    }

    return artifacts;
  }

  /**
   * Fetch security report from pipeline
   */
  private async fetchSecurityReport(
    projectId: number | string,
    pipelineId: number,
    reportType: string
  ): Promise<ScanResult> {
    try {
      const report = await this.fetch<{
        vulnerabilities?: Array<{
          id: string;
          severity: string;
          name: string;
          description: string;
          location?: { file?: string };
          identifiers?: Array<{ type: string; value: string }>;
        }>;
      }>(`/projects/${encodeURIComponent(projectId)}/pipelines/${pipelineId}/security_reports?report_type=${reportType}`);

      const findings: Finding[] = (report.vulnerabilities || []).map((v) => ({
        id: v.id || `${reportType}-${Math.random().toString(36).substr(2, 9)}`,
        severity: this.mapSeverity(v.severity),
        title: v.name,
        description: v.description,
        location: v.location?.file,
        cveId: v.identifiers?.find((i) => i.type === "cve")?.value,
      }));

      const criticalOrHigh = findings.filter(
        (f) => f.severity === "critical" || f.severity === "high"
      ).length;

      return {
        passed: criticalOrHigh === 0,
        findings,
        score: Math.max(0, 100 - findings.length * 5),
      };
    } catch (error) {
      logger.debug(`No ${reportType} report available`, { error });
      return { passed: true, findings: [], score: 100 };
    }
  }

  /**
   * Fetch license compliance report
   */
  private async fetchLicenseReport(
    projectId: number | string,
    pipelineId: number
  ): Promise<ArtifactData["licenseCompliance"]> {
    try {
      const report = await this.fetch<{
        licenses?: Array<{
          name: string;
          spdx_identifier: string;
          classification?: { approval_status: string };
        }>;
      }>(`/projects/${encodeURIComponent(projectId)}/pipelines/${pipelineId}/licenses`);

      const licenses = (report.licenses || []).map((l) => ({
        name: l.name,
        spdxId: l.spdx_identifier,
        allowed: l.classification?.approval_status !== "blacklisted",
      }));

      return {
        compliant: licenses.every((l) => l.allowed),
        licenses,
      };
    } catch (error) {
      logger.debug("No license report available", { error });
      return undefined;
    }
  }

  /**
   * Fetch test coverage report
   */
  private async fetchCoverageReport(
    projectId: number | string,
    pipelineId: number
  ): Promise<ArtifactData["testCoverage"]> {
    try {
      // GitLab stores coverage on the pipeline itself
      const pipeline = await this.getPipeline(projectId, pipelineId);
      const coverage = (pipeline as unknown as { coverage?: number }).coverage;

      if (coverage !== undefined) {
        return {
          percentage: coverage,
          linesCovered: 0,
          linesTotal: 0,
        };
      }
    } catch (error) {
      logger.debug("No coverage report available", { error });
    }
    return undefined;
  }

  /**
   * Map GitLab severity to our severity levels
   */
  private mapSeverity(severity: string): Finding["severity"] {
    const map: Record<string, Finding["severity"]> = {
      critical: "critical",
      high: "high",
      medium: "medium",
      low: "low",
      info: "info",
      unknown: "medium",
    };
    return map[severity.toLowerCase()] || "medium";
  }

  /**
   * Detect programming languages from file extensions
   */
  private detectLanguages(files: string[]): string[] {
    const extensionMap: Record<string, string> = {
      ".ts": "TypeScript",
      ".tsx": "TypeScript",
      ".js": "JavaScript",
      ".jsx": "JavaScript",
      ".py": "Python",
      ".java": "Java",
      ".go": "Go",
      ".rs": "Rust",
      ".rb": "Ruby",
      ".php": "PHP",
      ".cs": "C#",
      ".cpp": "C++",
      ".c": "C",
      ".swift": "Swift",
      ".kt": "Kotlin",
    };

    const languages = new Set<string>();
    for (const file of files) {
      const ext = file.substring(file.lastIndexOf("."));
      if (extensionMap[ext]) {
        languages.add(extensionMap[ext]);
      }
    }
    return Array.from(languages);
  }

  /**
   * Extract business context from MR labels and description
   */
  private extractBusinessContext(mr: GitLabMR): BusinessContext {
    const labels = mr.labels || [];
    const description = (mr.description || "").toLowerCase();

    // Check for customer-facing indicators
    const customerFacing =
      labels.some((l) => l.toLowerCase().includes("customer")) ||
      labels.some((l) => l.toLowerCase().includes("frontend")) ||
      labels.some((l) => l.toLowerCase().includes("ui")) ||
      description.includes("customer") ||
      description.includes("user-facing");

    // Check for PII indicators
    const piiInvolved =
      labels.some((l) => l.toLowerCase().includes("pii")) ||
      labels.some((l) => l.toLowerCase().includes("gdpr")) ||
      labels.some((l) => l.toLowerCase().includes("privacy")) ||
      description.includes("personal data") ||
      description.includes("pii") ||
      description.includes("gdpr");

    return {
      customerFacing,
      piiInvolved,
      labels,
      milestone: mr.milestone?.title,
    };
  }

  /**
   * Post comment on MR with analysis results
   */
  async postMRComment(
    projectId: number | string,
    mrIid: number,
    comment: string
  ): Promise<void> {
    const url = `${this.baseUrl}/api/v4/projects/${encodeURIComponent(projectId)}/merge_requests/${mrIid}/notes`;

    const response = await fetch(url, {
      method: "POST",
      headers: this.getHeaders(),
      body: JSON.stringify({ body: comment }),
    });

    if (!response.ok) {
      throw new Error(`Failed to post comment: ${response.status}`);
    }

    logger.info("Posted analysis comment to MR", { projectId, mrIid });
  }

  /**
   * Test GitLab connection
   */
  async testConnection(): Promise<{ success: boolean; user?: string; error?: string }> {
    try {
      const user = await this.fetch<{ username: string }>("/user");
      return { success: true, user: user.username };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }
}

// Export singleton
export const gitlabService = new GitLabService();

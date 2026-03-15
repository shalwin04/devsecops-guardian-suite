import { useEffect, useState } from "react";
import {
  Shield,
  RefreshCw,
  Play,
  Loader2,
  GitBranch,
  TestTube,
  FileText,
  Settings,
  Wrench,
  Download,
  X,
  Check,
  AlertTriangle,
} from "lucide-react";
import { StatsCard } from "../components/dashboard/StatsCard";
import { ModuleCard } from "../components/dashboard/ModuleCard";
import { ScoreBadge } from "../components/common/ScoreBadge";
import type { ModuleName, DashboardStats, GuardianSuiteResult } from "../types";
import { getDashboardStats } from "../services/api";
import api from "../services/api";

// Mock evidence data for testing
const mockEvidence = {
  mrId: 123,
  pipelineId: 456,
  projectId: 789,
  timestamp: new Date().toISOString(),
  mrAuthor: "john.developer",
  artifacts: {
    sast: {
      passed: false,
      findings: [
        {
          id: "SAST-001",
          severity: "high",
          title: "SQL Injection vulnerability",
          description: "User input concatenated directly into SQL query",
          location: "src/api/users.ts:45",
          cvssScore: 8.5,
        },
        {
          id: "SAST-002",
          severity: "medium",
          title: "XSS vulnerability",
          description: "Unescaped output rendered in HTML template",
          location: "src/components/Profile.tsx:23",
          cvssScore: 5.5,
        },
      ],
      score: 65,
    },
    dast: { passed: true, findings: [], score: 100 },
    sbom: {
      format: "cyclonedx",
      components: 142,
      vulnerabilities: 3,
      generatedAt: new Date().toISOString(),
    },
    dependencyScanning: {
      passed: false,
      findings: [
        {
          id: "DEP-001",
          severity: "critical",
          title: "Critical vulnerability in lodash",
          description: "Prototype pollution vulnerability CVE-2021-23337",
          location: "node_modules/lodash",
          cveId: "CVE-2021-23337",
          cvssScore: 9.8,
        },
      ],
      score: 50,
    },
    licenseCompliance: {
      compliant: false,
      licenses: [
        { name: "MIT", spdxId: "MIT", allowed: true },
        { name: "GPL-3.0", spdxId: "GPL-3.0", allowed: false },
      ],
    },
    testCoverage: { percentage: 72, linesCovered: 3600, linesTotal: 5000 },
  },
  codeChanges: {
    filesChanged: [
      "src/api/users.ts",
      "src/components/Profile.tsx",
      "Dockerfile",
      ".env.local",
      "credentials.json",
    ],
    additions: 250,
    deletions: 45,
    languages: ["TypeScript", "JavaScript"],
    // Mock diff with fake secret patterns for testing
    diff: `
+const apiKey = "sk_live_FAKE_TEST_KEY_12345678";
+const awsAccessKey = "AKIAFAKETEST12345678";
+const dbPassword = "TestPassword123!";
+export const config = { secret: "fake-test-secret-1234" };
`,
  },
  approvals: {
    required: 2,
    current: 1,
    approvers: [
      {
        username: "john.developer",
        approvedAt: new Date().toISOString(),
        mfaEnabled: false,
      },
    ],
  },
  businessContext: {
    customerFacing: true,
    piiInvolved: true,
    sprint: 15,
    labels: ["payments", "user-data", "security-review"],
    milestone: "Q1-Release",
  },
};

interface Policy {
  filename: string;
  framework: string;
  version: string;
  description: string;
  ruleCount: number;
}

export function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<GuardianSuiteResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gitlabConnected, setGitlabConnected] = useState<boolean | null>(null);

  // GitLab form state
  const [showGitlabForm, setShowGitlabForm] = useState(false);
  const [projectId, setProjectId] = useState("");
  const [mrIid, setMrIid] = useState("");
  const [postComment, setPostComment] = useState(false);

  // Modals
  const [showPolicies, setShowPolicies] = useState(false);
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [loadingPolicies, setLoadingPolicies] = useState(false);

  const [showAutoFix, setShowAutoFix] = useState(false);
  const [applyingFixes, setApplyingFixes] = useState(false);
  const [fixResult, setFixResult] = useState<{
    success: boolean;
    mrUrl?: string;
    summary?: { applied: number; failed: number };
  } | null>(null);

  useEffect(() => {
    loadStats();
    checkGitlabConnection();
  }, []);

  async function loadStats() {
    try {
      const data = await getDashboardStats();
      setStats(data);
    } catch (error) {
      console.error("Failed to load stats:", error);
    } finally {
      setLoading(false);
    }
  }

  async function checkGitlabConnection() {
    try {
      const response = await api.get("/api/analyze/test-gitlab");
      setGitlabConnected(response.data.status === "connected");
    } catch {
      setGitlabConnected(false);
    }
  }

  async function runMockAnalysis() {
    setAnalyzing(true);
    setError(null);

    try {
      const response = await api.post("/api/analyze", mockEvidence);
      setResult(response.data.result);
    } catch (err) {
      console.error("Analysis failed:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Failed to run analysis. Is the backend running?"
      );
    } finally {
      setAnalyzing(false);
    }
  }

  async function runGitlabAnalysis() {
    if (!projectId || !mrIid) {
      setError("Please enter Project ID and MR IID");
      return;
    }

    setAnalyzing(true);
    setError(null);

    try {
      const response = await api.post("/api/analyze/gitlab", {
        projectId: projectId.includes("/") ? projectId : parseInt(projectId, 10),
        mrIid: parseInt(mrIid, 10),
        postComment,
      });
      setResult(response.data.result);
      setShowGitlabForm(false);
    } catch (err: unknown) {
      console.error("GitLab analysis failed:", err);
      const errorMessage =
        err && typeof err === "object" && "response" in err
          ? (err as { response?: { data?: { error?: string } } }).response?.data
              ?.error
          : err instanceof Error
          ? err.message
          : "Failed to analyze GitLab MR";
      setError(errorMessage || "Failed to analyze GitLab MR");
    } finally {
      setAnalyzing(false);
    }
  }

  async function generateReport(format: "html" | "markdown" | "json") {
    if (!result) return;

    try {
      const response = await api.post(
        "/api/reports/generate",
        { result, format, includeDetails: true },
        { responseType: "blob" }
      );

      // Download the file
      const blob = new Blob([response.data], {
        type:
          format === "html"
            ? "text/html"
            : format === "markdown"
            ? "text/markdown"
            : "application/json",
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `guardian-report-mr${result.mrId}.${format === "markdown" ? "md" : format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to generate report:", err);
      setError("Failed to generate report");
    }
  }

  async function loadPolicies() {
    setLoadingPolicies(true);
    try {
      const response = await api.get("/api/policies");
      setPolicies(response.data.policies);
      setShowPolicies(true);
    } catch (err) {
      console.error("Failed to load policies:", err);
      setError("Failed to load policies");
    } finally {
      setLoadingPolicies(false);
    }
  }

  async function applyAutoFixes() {
    if (!result || !projectId) {
      setError("Please run a GitLab analysis first to apply fixes");
      return;
    }

    setApplyingFixes(true);
    setFixResult(null);

    try {
      // Get all auto-fixable findings
      const allFindings = Object.values(result.moduleResults)
        .filter(Boolean)
        .flatMap((m) => m!.findings)
        .filter((f) => f.autoFixAvailable);

      if (allFindings.length === 0) {
        setError("No auto-fixable findings found");
        setApplyingFixes(false);
        return;
      }

      const response = await api.post("/api/fixes/apply", {
        projectId: projectId.includes("/") ? projectId : parseInt(projectId, 10),
        branch: "main", // You might want to make this configurable
        findings: allFindings,
        options: {
          createNewBranch: true,
          createMR: true,
          mrTitle: `🛡️ Security fixes for MR #${result.mrId}`,
        },
      });

      setFixResult({
        success: response.data.success,
        mrUrl: response.data.mrUrl,
        summary: response.data.summary,
      });
    } catch (err) {
      console.error("Failed to apply fixes:", err);
      setError("Failed to apply auto-fixes");
    } finally {
      setApplyingFixes(false);
    }
  }

  const modules: ModuleName[] = [
    "compliance",
    "security",
    "cost",
    "performance",
    "planning",
  ];

  const autoFixableCount = result
    ? Object.values(result.moduleResults)
        .filter(Boolean)
        .flatMap((m) => m!.findings)
        .filter((f) => f.autoFixAvailable).length
    : 0;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Shield className="w-8 h-8 text-blue-600" />
              <div>
                <h1 className="text-xl font-bold text-gray-900">
                  DevSecOps Guardian Suite
                </h1>
                <p className="text-sm text-gray-500">
                  Unified security, compliance & optimization
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span
                className={`text-xs px-2 py-1 rounded ${
                  gitlabConnected
                    ? "bg-green-100 text-green-800"
                    : gitlabConnected === false
                    ? "bg-red-100 text-red-800"
                    : "bg-gray-100 text-gray-800"
                }`}
              >
                GitLab:{" "}
                {gitlabConnected
                  ? "Connected"
                  : gitlabConnected === false
                  ? "Not Connected"
                  : "Checking..."}
              </span>
              <button
                className="btn-secondary flex items-center gap-2"
                onClick={loadStats}
              >
                <RefreshCw className="w-4 h-4" />
                Refresh
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatsCard
            title="Compliance Rate"
            value={`${stats?.complianceRate || 0}%`}
            change={5}
            icon="shield"
            color="blue"
          />
          <StatsCard
            title="Vulns Blocked"
            value={stats?.vulnsBlocked || 0}
            change={12}
            icon="lock"
            color="red"
          />
          <StatsCard
            title="Cost Savings YTD"
            value={`$${((stats?.costSavingsYtd || 0) / 1000).toFixed(0)}K`}
            change={23}
            icon="dollar"
            color="green"
          />
          <StatsCard
            title="Avg Score"
            value={stats?.avgScore || 0}
            change={3}
            icon="trending"
            color="purple"
          />
        </div>

        {/* Error Display */}
        {error && (
          <div className="mb-8 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-500 mt-0.5" />
            <div className="flex-1">
              <p className="text-red-700 font-medium">Error</p>
              <p className="text-red-600 text-sm">{error}</p>
            </div>
            <button onClick={() => setError(null)} className="text-red-500">
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Fix Result */}
        {fixResult && (
          <div
            className={`mb-8 p-4 rounded-lg flex items-start gap-3 ${
              fixResult.success
                ? "bg-green-50 border border-green-200"
                : "bg-yellow-50 border border-yellow-200"
            }`}
          >
            {fixResult.success ? (
              <Check className="w-5 h-5 text-green-500 mt-0.5" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-yellow-500 mt-0.5" />
            )}
            <div className="flex-1">
              <p
                className={`font-medium ${
                  fixResult.success ? "text-green-700" : "text-yellow-700"
                }`}
              >
                {fixResult.success
                  ? "Auto-fixes applied successfully!"
                  : "Some fixes could not be applied"}
              </p>
              {fixResult.summary && (
                <p className="text-sm mt-1">
                  Applied: {fixResult.summary.applied} | Failed:{" "}
                  {fixResult.summary.failed}
                </p>
              )}
              {fixResult.mrUrl && (
                <a
                  href={fixResult.mrUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 underline text-sm mt-1 block"
                >
                  View Merge Request
                </a>
              )}
            </div>
            <button onClick={() => setFixResult(null)}>
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* GitLab Analysis Form */}
        {showGitlabForm && (
          <div className="mb-8 p-6 bg-white border border-gray-200 rounded-lg shadow-sm">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <GitBranch className="w-5 h-5" />
              Analyze GitLab Merge Request
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Project ID or Path
                </label>
                <input
                  type="text"
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  placeholder="e.g., 12345 or namespace/project"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Merge Request IID
                </label>
                <input
                  type="number"
                  value={mrIid}
                  onChange={(e) => setMrIid(e.target.value)}
                  placeholder="e.g., 42"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>
            <div className="flex items-center gap-2 mb-4">
              <input
                type="checkbox"
                id="postComment"
                checked={postComment}
                onChange={(e) => setPostComment(e.target.checked)}
                className="rounded border-gray-300"
              />
              <label htmlFor="postComment" className="text-sm text-gray-700">
                Post analysis results as MR comment
              </label>
            </div>
            <div className="flex gap-3">
              <button
                onClick={runGitlabAnalysis}
                disabled={analyzing}
                className="btn-primary flex items-center gap-2"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    Analyze MR
                  </>
                )}
              </button>
              <button
                onClick={() => setShowGitlabForm(false)}
                className="btn-secondary"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Policies Modal */}
        {showPolicies && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[80vh] overflow-hidden">
              <div className="p-4 border-b flex items-center justify-between">
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  <Settings className="w-5 h-5" />
                  Policy Configuration
                </h3>
                <button onClick={() => setShowPolicies(false)}>
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-4 overflow-y-auto max-h-[60vh]">
                {policies.length === 0 ? (
                  <p className="text-gray-500">No policies found</p>
                ) : (
                  <div className="space-y-3">
                    {policies.map((policy) => (
                      <div
                        key={policy.filename}
                        className="p-4 border rounded-lg hover:border-blue-300 cursor-pointer"
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <h4 className="font-medium">{policy.framework}</h4>
                            <p className="text-sm text-gray-500">
                              {policy.description || "No description"}
                            </p>
                          </div>
                          <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                            {policy.ruleCount} rules
                          </span>
                        </div>
                        <div className="mt-2 text-xs text-gray-400">
                          {policy.filename} • v{policy.version}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="p-4 border-t bg-gray-50">
                <p className="text-sm text-gray-600">
                  Policies are stored in <code>.compliance/*.yml</code> files.
                  Edit them directly or use the API.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Auto-Fix Modal */}
        {showAutoFix && result && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4">
              <div className="p-4 border-b flex items-center justify-between">
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  <Wrench className="w-5 h-5" />
                  Apply Auto-Fixes
                </h3>
                <button onClick={() => setShowAutoFix(false)}>
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-4">
                <p className="mb-4">
                  Found <strong>{autoFixableCount}</strong> issues that can be
                  auto-fixed.
                </p>
                <div className="space-y-2 max-h-64 overflow-y-auto mb-4">
                  {Object.values(result.moduleResults)
                    .filter(Boolean)
                    .flatMap((m) => m!.findings)
                    .filter((f) => f.autoFixAvailable)
                    .slice(0, 10)
                    .map((finding) => (
                      <div
                        key={finding.id}
                        className="p-2 bg-gray-50 rounded text-sm flex items-center gap-2"
                      >
                        <Check className="w-4 h-4 text-green-500" />
                        <span>{finding.title}</span>
                      </div>
                    ))}
                  {autoFixableCount > 10 && (
                    <p className="text-sm text-gray-500">
                      ... and {autoFixableCount - 10} more
                    </p>
                  )}
                </div>
                <div className="bg-yellow-50 p-3 rounded-lg mb-4">
                  <p className="text-sm text-yellow-800">
                    <strong>Note:</strong> This will create a new branch with
                    the fixes and open a merge request.
                  </p>
                </div>
              </div>
              <div className="p-4 border-t flex gap-3 justify-end">
                <button
                  onClick={() => setShowAutoFix(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    setShowAutoFix(false);
                    applyAutoFixes();
                  }}
                  disabled={applyingFixes || !gitlabConnected}
                  className="btn-primary flex items-center gap-2"
                >
                  {applyingFixes ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Applying...
                    </>
                  ) : (
                    <>
                      <Wrench className="w-4 h-4" />
                      Apply Fixes
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Current Analysis */}
        {result && (
          <div className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Latest Analysis</h2>
              <div className="flex items-center gap-3">
                <span className="text-sm text-gray-500">MR #{result.mrId}</span>
                <span
                  className={`px-2 py-1 rounded text-xs font-medium ${
                    result.status === "passed"
                      ? "bg-green-100 text-green-800"
                      : result.status === "warning"
                      ? "bg-yellow-100 text-yellow-800"
                      : "bg-red-100 text-red-800"
                  }`}
                >
                  {result.status.toUpperCase()}
                </span>
                <ScoreBadge score={result.overallScore} size="lg" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {modules.map((module) => (
                <ModuleCard
                  key={module}
                  module={module}
                  result={result.moduleResults[module]}
                  onClick={() => console.log(`View ${module} details`)}
                />
              ))}
            </div>

            {/* Findings Summary */}
            {result.moduleResults.compliance && result.moduleResults.security && (
              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="card">
                  <h3 className="font-semibold mb-3">
                    Compliance Findings (
                    {result.moduleResults.compliance.findings.length})
                  </h3>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {result.moduleResults.compliance.findings
                      .slice(0, 5)
                      .map((finding) => (
                        <div
                          key={finding.id}
                          className="p-2 bg-gray-50 rounded text-sm"
                        >
                          <span
                            className={`inline-block px-1.5 py-0.5 rounded text-xs font-medium mr-2 ${
                              finding.severity === "critical"
                                ? "bg-red-100 text-red-800"
                                : finding.severity === "high"
                                ? "bg-orange-100 text-orange-800"
                                : finding.severity === "medium"
                                ? "bg-yellow-100 text-yellow-800"
                                : "bg-gray-100 text-gray-800"
                            }`}
                          >
                            {finding.severity.toUpperCase()}
                          </span>
                          {finding.title}
                        </div>
                      ))}
                    {result.moduleResults.compliance.findings.length > 5 && (
                      <p className="text-sm text-gray-500">
                        +{result.moduleResults.compliance.findings.length - 5}{" "}
                        more
                      </p>
                    )}
                  </div>
                </div>

                <div className="card">
                  <h3 className="font-semibold mb-3">
                    Security Findings (
                    {result.moduleResults.security.findings.length})
                  </h3>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {result.moduleResults.security.findings
                      .slice(0, 5)
                      .map((finding) => (
                        <div
                          key={finding.id}
                          className="p-2 bg-gray-50 rounded text-sm"
                        >
                          <span
                            className={`inline-block px-1.5 py-0.5 rounded text-xs font-medium mr-2 ${
                              finding.severity === "critical"
                                ? "bg-red-100 text-red-800"
                                : finding.severity === "high"
                                ? "bg-orange-100 text-orange-800"
                                : finding.severity === "medium"
                                ? "bg-yellow-100 text-yellow-800"
                                : "bg-gray-100 text-gray-800"
                            }`}
                          >
                            {finding.severity.toUpperCase()}
                          </span>
                          {finding.title}
                          {finding.autoFixAvailable && (
                            <span className="ml-2 text-xs text-green-600">
                              [Auto-fix]
                            </span>
                          )}
                        </div>
                      ))}
                    {result.moduleResults.security.findings.length > 5 && (
                      <p className="text-sm text-gray-500">
                        +{result.moduleResults.security.findings.length - 5}{" "}
                        more
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Execution Time */}
            <div className="mt-4 text-sm text-gray-500">
              Analysis completed in {(result.executionTime / 1000).toFixed(1)}s
            </div>
          </div>
        )}

        {/* Quick Actions */}
        <div className="card">
          <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
          <div className="flex flex-wrap gap-3">
            <button
              className="btn-primary flex items-center gap-2"
              onClick={() => setShowGitlabForm(true)}
              disabled={analyzing || !gitlabConnected}
            >
              <GitBranch className="w-4 h-4" />
              Analyze GitLab MR
            </button>
            <button
              className="btn-secondary flex items-center gap-2"
              onClick={runMockAnalysis}
              disabled={analyzing}
            >
              {analyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <TestTube className="w-4 h-4" />
                  Test with Mock Data
                </>
              )}
            </button>

            {/* Report Generation Dropdown */}
            <div className="relative group">
              <button
                className="btn-secondary flex items-center gap-2"
                disabled={!result}
              >
                <FileText className="w-4 h-4" />
                Generate Report
                <Download className="w-3 h-3" />
              </button>
              <div className="absolute top-full left-0 mt-1 bg-white border rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-10">
                <button
                  onClick={() => generateReport("html")}
                  className="block w-full px-4 py-2 text-left text-sm hover:bg-gray-50"
                  disabled={!result}
                >
                  Download HTML
                </button>
                <button
                  onClick={() => generateReport("markdown")}
                  className="block w-full px-4 py-2 text-left text-sm hover:bg-gray-50"
                  disabled={!result}
                >
                  Download Markdown
                </button>
                <button
                  onClick={() => generateReport("json")}
                  className="block w-full px-4 py-2 text-left text-sm hover:bg-gray-50"
                  disabled={!result}
                >
                  Download JSON
                </button>
              </div>
            </div>

            <button
              className="btn-secondary flex items-center gap-2"
              onClick={loadPolicies}
              disabled={loadingPolicies}
            >
              {loadingPolicies ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Settings className="w-4 h-4" />
              )}
              Configure Policies
            </button>

            {autoFixableCount > 0 && (
              <button
                className="btn-secondary flex items-center gap-2 bg-green-50 border-green-200 text-green-700 hover:bg-green-100"
                onClick={() => setShowAutoFix(true)}
                disabled={applyingFixes || !gitlabConnected}
              >
                <Wrench className="w-4 h-4" />
                Apply Auto-Fixes ({autoFixableCount})
              </button>
            )}
          </div>
          {!gitlabConnected && (
            <p className="mt-4 text-sm text-amber-600">
              GitLab not connected. Set GITLAB_TOKEN in backend/.env to analyze
              real MRs and apply fixes.
            </p>
          )}
        </div>
      </main>
    </div>
  );
}

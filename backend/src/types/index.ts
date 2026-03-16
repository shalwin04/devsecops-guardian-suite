/**
 * Core type definitions for DevSecOps Guardian Suite
 */

// =============================================================================
// Evidence Graph Types
// =============================================================================

export interface EvidenceGraph {
  mrId: number;
  pipelineId: number;
  projectId: number;
  timestamp: string;
  artifacts: ArtifactData;
  codeChanges: CodeChanges;
  approvals: ApprovalData;
  businessContext: BusinessContext;
  mrAuthor?: string; // Username of the MR author
}

export interface ArtifactData {
  sast?: ScanResult;
  dast?: ScanResult;
  sbom?: SBOMData;
  containerScanning?: ScanResult;
  dependencyScanning?: ScanResult;
  licenseCompliance?: LicenseData;
  testCoverage?: CoverageData;
}

export interface ScanResult {
  passed: boolean;
  findings: Finding[];
  score?: number;
  reportUrl?: string;
}

export interface Finding {
  id: string;
  severity: "critical" | "high" | "medium" | "low" | "info";
  title: string;
  description: string;
  location?: string;
  cveId?: string;
  cvssScore?: number;
}

export interface TriagedFinding extends Finding {
  riskScore: number;
  dismissed: boolean;
  dismissReason?: string;
  adjustments: string[];
}

export interface AutoFixResult {
  findingId: string;
  fixType: string;
  description: string;
  suggestedCode?: string;
  command?: string;
  explanation: string;
}

export interface PolicyRule {
  id: string;
  name: string;
  severity: "critical" | "high" | "medium" | "low";
  condition: string;
  message: string;
}

export interface PolicyViolation {
  id: string;
  severity: "critical" | "high" | "medium" | "low";
  message: string;
  ruleName: string;
}

export interface SBOMData {
  format: "cyclonedx" | "spdx";
  components: number;
  vulnerabilities: number;
  generatedAt: string;
}

export interface LicenseData {
  compliant: boolean;
  licenses: LicenseInfo[];
}

export interface LicenseInfo {
  name: string;
  spdxId: string;
  allowed: boolean;
}

export interface CoverageData {
  percentage: number;
  linesCovered: number;
  linesTotal: number;
}

export interface CodeChanges {
  filesChanged: string[];
  additions: number;
  deletions: number;
  languages: string[];
  diff?: string; // Raw diff/patch content of the MR
}

export interface ApprovalData {
  required: number;
  current: number;
  approvers: Approver[];
}

export interface Approver {
  username: string;
  approvedAt: string;
  mfaEnabled?: boolean;
}

export interface BusinessContext {
  customerFacing: boolean;
  piiInvolved: boolean;
  sprint?: number;
  labels: string[];
  milestone?: string;
}

// =============================================================================
// Module Result Types
// =============================================================================

export interface ModuleResult {
  module: ModuleName;
  score: number;
  passed: boolean;
  findings: ModuleFinding[];
  recommendations: Recommendation[];
  executionTime: number;
}

export type ModuleName = "compliance" | "security" | "cost" | "performance" | "planning";

export interface ModuleFinding {
  id: string;
  severity: "critical" | "high" | "medium" | "low" | "info";
  title: string;
  description: string;
  category: string;
  autoFixAvailable: boolean;
  evidence?: Record<string, unknown>;
}

export interface Recommendation {
  id: string;
  priority: "immediate" | "short-term" | "long-term";
  title: string;
  description: string;
  estimatedImpact: string;
  autoFixAvailable: boolean;
}

// =============================================================================
// Guardian Suite Result
// =============================================================================

export interface GuardianSuiteResult {
  id: string;
  mrId: number;
  projectId: number;
  timestamp: string;
  overallScore: number;
  status: "passed" | "warning" | "blocked";
  moduleResults: Record<ModuleName, ModuleResult>;
  unifiedRecommendations: Recommendation[];
  executionTime: number;
}

// =============================================================================
// Agent State Types (for LangGraph)
// =============================================================================

export interface AgentState {
  evidenceGraph: EvidenceGraph;
  moduleResults: Partial<Record<ModuleName, ModuleResult>>;
  currentPhase: "collecting" | "analyzing" | "deciding" | "acting" | "complete";
  errors: AgentError[];
  metadata: Record<string, unknown>;
}

export interface AgentError {
  module?: ModuleName;
  code: string;
  message: string;
  timestamp: string;
}

// =============================================================================
// API Types
// =============================================================================

export interface AnalyzeRequest {
  projectId: number;
  mrIid: number;
  pipelineId?: number;
  modules?: ModuleName[];
}

export interface AnalyzeResponse {
  jobId: string;
  status: "queued" | "processing" | "complete" | "failed";
  result?: GuardianSuiteResult;
  error?: string;
}

export interface WebhookPayload {
  object_kind: string;
  event_type: string;
  project: {
    id: number;
    name: string;
    path_with_namespace: string;
  };
  object_attributes?: {
    iid: number;
    state: string;
    action: string;
  };
  pipeline?: {
    id: number;
    status: string;
  };
}

// =============================================================================
// Configuration Types
// =============================================================================

export interface GuardianConfig {
  modules: ModuleConfig[];
  scoring: ScoringConfig;
  notifications: NotificationConfig;
}

export interface ModuleConfig {
  name: ModuleName;
  enabled: boolean;
  priority: number;
  settings: Record<string, unknown>;
}

export interface ScoringConfig {
  weights: Record<ModuleName, number>;
  thresholds: {
    green: number;
    yellow: number;
    red: number;
  };
}

export interface NotificationConfig {
  mrComments: boolean;
  slack?: {
    enabled: boolean;
    webhook?: string;
  };
}

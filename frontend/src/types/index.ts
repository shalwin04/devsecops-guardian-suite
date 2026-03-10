/**
 * Frontend type definitions
 * Mirrors backend types for type safety
 */

export type ModuleName = "compliance" | "security" | "cost" | "performance" | "planning";

export type Severity = "critical" | "high" | "medium" | "low" | "info";

export type Status = "passed" | "warning" | "blocked";

export interface ModuleFinding {
  id: string;
  severity: Severity;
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

export interface ModuleResult {
  module: ModuleName;
  score: number;
  passed: boolean;
  findings: ModuleFinding[];
  recommendations: Recommendation[];
  executionTime: number;
}

export interface GuardianSuiteResult {
  id: string;
  mrId: number;
  projectId: number;
  timestamp: string;
  overallScore: number;
  status: Status;
  moduleResults: Record<ModuleName, ModuleResult>;
  unifiedRecommendations: Recommendation[];
  executionTime: number;
}

export interface AnalysisJob {
  jobId: string;
  status: "queued" | "processing" | "complete" | "failed";
  result?: GuardianSuiteResult;
  error?: string;
}

// Dashboard stats
export interface DashboardStats {
  totalAnalyses: number;
  passRate: number;
  avgScore: number;
  costSavingsYtd: number;
  vulnsBlocked: number;
  complianceRate: number;
}

// Module info for display
export interface ModuleInfo {
  name: ModuleName;
  displayName: string;
  description: string;
  icon: string;
  color: string;
}

export const MODULE_INFO: Record<ModuleName, ModuleInfo> = {
  compliance: {
    name: "compliance",
    displayName: "Compliance",
    description: "Policy-as-code compliance checking",
    icon: "Shield",
    color: "blue",
  },
  security: {
    name: "security",
    displayName: "Security",
    description: "Vulnerability triage and remediation",
    icon: "Lock",
    color: "red",
  },
  cost: {
    name: "cost",
    displayName: "Cost",
    description: "Pipeline optimization and savings",
    icon: "DollarSign",
    color: "green",
  },
  performance: {
    name: "performance",
    displayName: "Performance",
    description: "Regression detection and benchmarking",
    icon: "Zap",
    color: "yellow",
  },
  planning: {
    name: "planning",
    displayName: "Planning",
    description: "Sprint planning and scope validation",
    icon: "Calendar",
    color: "purple",
  },
};

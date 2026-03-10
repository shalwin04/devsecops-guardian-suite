import { useEffect, useState } from "react";
import { Shield, RefreshCw } from "lucide-react";
import { StatsCard } from "../components/dashboard/StatsCard";
import { ModuleCard } from "../components/dashboard/ModuleCard";
import { ScoreBadge } from "../components/common/ScoreBadge";
import type { ModuleName, DashboardStats, GuardianSuiteResult } from "../types";
import { getDashboardStats } from "../services/api";

// Mock data for development
const mockResult: GuardianSuiteResult = {
  id: "test-123",
  mrId: 456,
  projectId: 1,
  timestamp: new Date().toISOString(),
  overallScore: 78,
  status: "warning",
  moduleResults: {
    compliance: {
      module: "compliance",
      score: 82,
      passed: true,
      findings: [
        {
          id: "comp-1",
          severity: "medium",
          title: "Missing SBOM",
          description: "Software Bill of Materials not generated",
          category: "sbom",
          autoFixAvailable: true,
        },
      ],
      recommendations: [],
      executionTime: 1200,
    },
    security: {
      module: "security",
      score: 65,
      passed: false,
      findings: [
        {
          id: "sec-1",
          severity: "high",
          title: "SQL Injection Risk",
          description: "Potential SQL injection in query builder",
          category: "sast",
          autoFixAvailable: true,
        },
        {
          id: "sec-2",
          severity: "medium",
          title: "Outdated Dependency",
          description: "lodash@4.17.20 has known vulnerabilities",
          category: "dependency",
          autoFixAvailable: true,
        },
      ],
      recommendations: [],
      executionTime: 2300,
    },
    cost: {
      module: "cost",
      score: 88,
      passed: true,
      findings: [],
      recommendations: [
        {
          id: "cost-rec-1",
          priority: "short-term",
          title: "Enable caching",
          description: "Pipeline caching can reduce build times by 40%",
          estimatedImpact: "$120/month savings",
          autoFixAvailable: true,
        },
      ],
      executionTime: 800,
    },
    performance: {
      module: "performance",
      score: 75,
      passed: true,
      findings: [
        {
          id: "perf-1",
          severity: "medium",
          title: "N+1 Query Detected",
          description: "Loop-based query pattern in UserController",
          category: "database",
          autoFixAvailable: true,
        },
      ],
      recommendations: [],
      executionTime: 1500,
    },
    planning: {
      module: "planning",
      score: 90,
      passed: true,
      findings: [],
      recommendations: [],
      executionTime: 500,
    },
  },
  unifiedRecommendations: [],
  executionTime: 6300,
};

export function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [_loading, setLoading] = useState(true);
  const [result] = useState<GuardianSuiteResult | null>(mockResult);
  void _loading; // Will be used for loading state UI

  useEffect(() => {
    loadStats();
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

  const modules: ModuleName[] = [
    "compliance",
    "security",
    "cost",
    "performance",
    "planning",
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Shield className="w-8 h-8 text-guardian-600" />
              <div>
                <h1 className="text-xl font-bold text-gray-900">
                  DevSecOps Guardian Suite
                </h1>
                <p className="text-sm text-gray-500">
                  Unified security, compliance & optimization
                </p>
              </div>
            </div>
            <button
              className="btn-secondary flex items-center gap-2"
              onClick={loadStats}
            >
              <RefreshCw className="w-4 h-4" />
              Refresh
            </button>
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

        {/* Current Analysis */}
        {result && (
          <div className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Latest Analysis</h2>
              <div className="flex items-center gap-3">
                <span className="text-sm text-gray-500">
                  MR #{result.mrId}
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
          </div>
        )}

        {/* Quick Actions */}
        <div className="card">
          <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
          <div className="flex flex-wrap gap-3">
            <button className="btn-primary">Analyze New MR</button>
            <button className="btn-secondary">Generate Report</button>
            <button className="btn-secondary">View All Findings</button>
            <button className="btn-secondary">Configure Policies</button>
          </div>
        </div>
      </main>
    </div>
  );
}

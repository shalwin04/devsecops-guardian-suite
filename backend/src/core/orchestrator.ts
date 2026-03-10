/**
 * Guardian Suite Orchestrator
 * Uses LangGraph for multi-agent orchestration
 */

import { StateGraph, END, START } from "@langchain/langgraph";
import { RunnableConfig } from "@langchain/core/runnables";
import type {
  AgentState,
  EvidenceGraph,
  ModuleName,
  ModuleResult,
  GuardianSuiteResult,
} from "../types/index.js";
import { complianceAgent } from "../agents/compliance/index.js";
import { securityAgent } from "../agents/security/index.js";
import { costAgent } from "../agents/cost/index.js";
import { performanceAgent } from "../agents/performance/index.js";
import { planningAgent } from "../agents/planning/index.js";
import { logger } from "../utils/logger.js";
import { v4 as uuidv4 } from "uuid";

// =============================================================================
// State Channel Definition
// =============================================================================

const agentStateChannels = {
  evidenceGraph: {
    value: (prev: EvidenceGraph, next: EvidenceGraph) => next ?? prev,
    default: () => ({}) as EvidenceGraph,
  },
  moduleResults: {
    value: (
      prev: Partial<Record<ModuleName, ModuleResult>>,
      next: Partial<Record<ModuleName, ModuleResult>>
    ) => ({ ...prev, ...next }),
    default: () => ({}) as Partial<Record<ModuleName, ModuleResult>>,
  },
  currentPhase: {
    value: (prev: AgentState["currentPhase"], next: AgentState["currentPhase"]) => next ?? prev,
    default: () => "collecting" as const,
  },
  errors: {
    value: (prev: AgentState["errors"], next: AgentState["errors"]) => [...prev, ...next],
    default: () => [] as AgentState["errors"],
  },
  metadata: {
    value: (prev: Record<string, unknown>, next: Record<string, unknown>) => ({ ...prev, ...next }),
    default: () => ({}) as Record<string, unknown>,
  },
};

// =============================================================================
// Node Functions
// =============================================================================

/**
 * Collect evidence from GitLab
 */
async function collectEvidence(
  state: AgentState,
  config?: RunnableConfig
): Promise<Partial<AgentState>> {
  logger.info("Collecting evidence from GitLab...");

  // Evidence is passed in via initial state
  // This node validates and enriches it
  const { evidenceGraph } = state;

  if (!evidenceGraph.mrId) {
    return {
      errors: [
        {
          code: "MISSING_MR_ID",
          message: "No MR ID provided in evidence graph",
          timestamp: new Date().toISOString(),
        },
      ],
    };
  }

  return {
    currentPhase: "analyzing",
    metadata: {
      collectionCompletedAt: new Date().toISOString(),
    },
  };
}

/**
 * Run compliance analysis
 */
async function runComplianceAnalysis(
  state: AgentState,
  config?: RunnableConfig
): Promise<Partial<AgentState>> {
  logger.info("Running compliance analysis...");

  try {
    const result = await complianceAgent.analyze(state.evidenceGraph);
    return {
      moduleResults: { compliance: result },
    };
  } catch (error) {
    logger.error("Compliance analysis failed", { error });
    return {
      errors: [
        {
          module: "compliance",
          code: "ANALYSIS_FAILED",
          message: error instanceof Error ? error.message : "Unknown error",
          timestamp: new Date().toISOString(),
        },
      ],
    };
  }
}

/**
 * Run security analysis
 */
async function runSecurityAnalysis(
  state: AgentState,
  config?: RunnableConfig
): Promise<Partial<AgentState>> {
  logger.info("Running security analysis...");

  try {
    const result = await securityAgent.analyze(state.evidenceGraph);
    return {
      moduleResults: { security: result },
    };
  } catch (error) {
    logger.error("Security analysis failed", { error });
    return {
      errors: [
        {
          module: "security",
          code: "ANALYSIS_FAILED",
          message: error instanceof Error ? error.message : "Unknown error",
          timestamp: new Date().toISOString(),
        },
      ],
    };
  }
}

/**
 * Run cost analysis
 */
async function runCostAnalysis(
  state: AgentState,
  config?: RunnableConfig
): Promise<Partial<AgentState>> {
  logger.info("Running cost analysis...");

  try {
    const result = await costAgent.analyze(state.evidenceGraph);
    return {
      moduleResults: { cost: result },
    };
  } catch (error) {
    logger.error("Cost analysis failed", { error });
    return {
      errors: [
        {
          module: "cost",
          code: "ANALYSIS_FAILED",
          message: error instanceof Error ? error.message : "Unknown error",
          timestamp: new Date().toISOString(),
        },
      ],
    };
  }
}

/**
 * Run performance analysis
 */
async function runPerformanceAnalysis(
  state: AgentState,
  config?: RunnableConfig
): Promise<Partial<AgentState>> {
  logger.info("Running performance analysis...");

  try {
    const result = await performanceAgent.analyze(state.evidenceGraph);
    return {
      moduleResults: { performance: result },
    };
  } catch (error) {
    logger.error("Performance analysis failed", { error });
    return {
      errors: [
        {
          module: "performance",
          code: "ANALYSIS_FAILED",
          message: error instanceof Error ? error.message : "Unknown error",
          timestamp: new Date().toISOString(),
        },
      ],
    };
  }
}

/**
 * Run planning analysis
 */
async function runPlanningAnalysis(
  state: AgentState,
  config?: RunnableConfig
): Promise<Partial<AgentState>> {
  logger.info("Running planning analysis...");

  try {
    const result = await planningAgent.analyze(state.evidenceGraph);
    return {
      moduleResults: { planning: result },
    };
  } catch (error) {
    logger.error("Planning analysis failed", { error });
    return {
      errors: [
        {
          module: "planning",
          code: "ANALYSIS_FAILED",
          message: error instanceof Error ? error.message : "Unknown error",
          timestamp: new Date().toISOString(),
        },
      ],
    };
  }
}

/**
 * Aggregate results and make final decision
 */
async function aggregateResults(
  state: AgentState,
  config?: RunnableConfig
): Promise<Partial<AgentState>> {
  logger.info("Aggregating results...");

  return {
    currentPhase: "deciding",
    metadata: {
      aggregationCompletedAt: new Date().toISOString(),
    },
  };
}

/**
 * Execute actions based on results
 */
async function executeActions(
  state: AgentState,
  config?: RunnableConfig
): Promise<Partial<AgentState>> {
  logger.info("Executing actions...");

  // TODO: Implement actions like:
  // - Post MR comments
  // - Create fix MRs
  // - Send notifications
  // - Update dashboards

  return {
    currentPhase: "complete",
    metadata: {
      actionsCompletedAt: new Date().toISOString(),
    },
  };
}

// =============================================================================
// Graph Builder
// =============================================================================

/**
 * Build the Guardian Suite orchestration graph
 */
export function buildGuardianGraph() {
  const graph = new StateGraph<AgentState>({
    channels: agentStateChannels,
  });

  // Add nodes
  graph.addNode("collect_evidence", collectEvidence);
  graph.addNode("compliance_analysis", runComplianceAnalysis);
  graph.addNode("security_analysis", runSecurityAnalysis);
  graph.addNode("cost_analysis", runCostAnalysis);
  graph.addNode("performance_analysis", runPerformanceAnalysis);
  graph.addNode("planning_analysis", runPlanningAnalysis);
  graph.addNode("aggregate_results", aggregateResults);
  graph.addNode("execute_actions", executeActions);

  // Define edges - parallel analysis after evidence collection
  graph.addEdge(START, "collect_evidence");

  // Fan out to all analysis nodes in parallel
  graph.addEdge("collect_evidence", "compliance_analysis");
  graph.addEdge("collect_evidence", "security_analysis");
  graph.addEdge("collect_evidence", "cost_analysis");
  graph.addEdge("collect_evidence", "performance_analysis");
  graph.addEdge("collect_evidence", "planning_analysis");

  // Fan in to aggregation
  graph.addEdge("compliance_analysis", "aggregate_results");
  graph.addEdge("security_analysis", "aggregate_results");
  graph.addEdge("cost_analysis", "aggregate_results");
  graph.addEdge("performance_analysis", "aggregate_results");
  graph.addEdge("planning_analysis", "aggregate_results");

  // Final actions
  graph.addEdge("aggregate_results", "execute_actions");
  graph.addEdge("execute_actions", END);

  return graph.compile();
}

// =============================================================================
// Orchestrator Class
// =============================================================================

export class GuardianOrchestrator {
  private graph: ReturnType<typeof buildGuardianGraph>;

  constructor() {
    this.graph = buildGuardianGraph();
  }

  /**
   * Run the full Guardian Suite analysis
   */
  async analyze(evidenceGraph: EvidenceGraph): Promise<GuardianSuiteResult> {
    const startTime = Date.now();
    const jobId = uuidv4();

    logger.info("Starting Guardian Suite analysis", {
      jobId,
      mrId: evidenceGraph.mrId,
      projectId: evidenceGraph.projectId,
    });

    const initialState: AgentState = {
      evidenceGraph,
      moduleResults: {},
      currentPhase: "collecting",
      errors: [],
      metadata: { jobId },
    };

    // Run the graph
    const finalState = await this.graph.invoke(initialState);

    // Calculate overall score
    const moduleResults = finalState.moduleResults as Record<ModuleName, ModuleResult>;
    const overallScore = this.calculateOverallScore(moduleResults);
    const status = this.determineStatus(overallScore);

    const result: GuardianSuiteResult = {
      id: jobId,
      mrId: evidenceGraph.mrId,
      projectId: evidenceGraph.projectId,
      timestamp: new Date().toISOString(),
      overallScore,
      status,
      moduleResults,
      unifiedRecommendations: this.unifyRecommendations(moduleResults),
      executionTime: Date.now() - startTime,
    };

    logger.info("Guardian Suite analysis complete", {
      jobId,
      overallScore,
      status,
      executionTime: result.executionTime,
    });

    return result;
  }

  /**
   * Calculate weighted overall score
   */
  private calculateOverallScore(moduleResults: Record<ModuleName, ModuleResult>): number {
    const weights: Record<ModuleName, number> = {
      compliance: 0.25,
      security: 0.3,
      cost: 0.15,
      performance: 0.2,
      planning: 0.1,
    };

    let totalWeight = 0;
    let weightedSum = 0;

    for (const [module, result] of Object.entries(moduleResults)) {
      if (result) {
        const weight = weights[module as ModuleName];
        weightedSum += result.score * weight;
        totalWeight += weight;
      }
    }

    return totalWeight > 0 ? Math.round(weightedSum / totalWeight) : 0;
  }

  /**
   * Determine overall status based on score
   */
  private determineStatus(score: number): "passed" | "warning" | "blocked" {
    if (score >= 90) return "passed";
    if (score >= 70) return "warning";
    return "blocked";
  }

  /**
   * Unify recommendations from all modules
   */
  private unifyRecommendations(
    moduleResults: Record<ModuleName, ModuleResult>
  ): GuardianSuiteResult["unifiedRecommendations"] {
    const allRecommendations = Object.values(moduleResults)
      .filter(Boolean)
      .flatMap((result) => result.recommendations);

    // Sort by priority
    const priorityOrder = { immediate: 0, "short-term": 1, "long-term": 2 };
    return allRecommendations.sort(
      (a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]
    );
  }
}

// Export singleton instance
export const orchestrator = new GuardianOrchestrator();

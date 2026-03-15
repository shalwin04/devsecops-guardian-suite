/**
 * Base Agent class for all Guardian Suite modules
 */

import { ChatAnthropic } from "@langchain/anthropic";
import { ChatOpenAI } from "@langchain/openai";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { PromptTemplate } from "@langchain/core/prompts";
import type { EvidenceGraph, ModuleResult, ModuleFinding, Recommendation, ModuleName } from "../types/index.js";
import { logger } from "../utils/logger.js";
import { config } from "../utils/config.js";

export abstract class BaseAgent {
  protected name: ModuleName;
  protected llm: BaseChatModel;

  constructor(name: ModuleName) {
    this.name = name;
    this.llm = this.initializeLLM();
  }

  /**
   * Initialize the LLM based on configuration
   */
  private initializeLLM(): BaseChatModel {
    const provider = config.llm.provider;
    const model = config.llm.model;
    const hasApiKey = Boolean(config.llm.apiKey);

    logger.debug(`Initializing LLM: provider=${provider}, model=${model || "default"}, hasApiKey=${hasApiKey}`);

    if (!hasApiKey) {
      logger.warn(`No API key configured for LLM provider: ${provider}. LLM features will use fallbacks.`);
    }

    if (provider === "anthropic") {
      return new ChatAnthropic({
        modelName: model || "claude-sonnet-4-20250514",
        anthropicApiKey: config.llm.apiKey,
        temperature: 0.1,
      });
    }

    if (provider === "google") {
      return new ChatGoogleGenerativeAI({
        model: model || "gemini-1.5-pro",
        apiKey: config.llm.apiKey,
        temperature: 0.1,
      });
    }

    return new ChatOpenAI({
      modelName: model || "gpt-4-turbo",
      openAIApiKey: config.llm.apiKey,
      temperature: 0.1,
    });
  }

  /**
   * Main analysis method - must be implemented by each agent
   */
  abstract analyze(evidence: EvidenceGraph): Promise<ModuleResult>;

  /**
   * Create a finding object
   */
  protected createFinding(
    id: string,
    severity: ModuleFinding["severity"],
    title: string,
    description: string,
    category: string,
    autoFixAvailable = false,
    evidence?: Record<string, unknown>
  ): ModuleFinding {
    return {
      id: `${this.name}-${id}`,
      severity,
      title,
      description,
      category,
      autoFixAvailable,
      evidence,
    };
  }

  /**
   * Create a recommendation object
   */
  protected createRecommendation(
    id: string,
    priority: Recommendation["priority"],
    title: string,
    description: string,
    estimatedImpact: string,
    autoFixAvailable = false
  ): Recommendation {
    return {
      id: `${this.name}-rec-${id}`,
      priority,
      title,
      description,
      estimatedImpact,
      autoFixAvailable,
    };
  }

  /**
   * Calculate module score based on findings
   */
  protected calculateScore(findings: ModuleFinding[]): number {
    if (findings.length === 0) return 100;

    const severityPenalties: Record<ModuleFinding["severity"], number> = {
      critical: 30,
      high: 20,
      medium: 10,
      low: 5,
      info: 0,
    };

    let totalPenalty = 0;
    for (const finding of findings) {
      totalPenalty += severityPenalties[finding.severity];
    }

    return Math.max(0, 100 - totalPenalty);
  }

  /**
   * Log agent activity
   */
  protected log(message: string, data?: Record<string, unknown>) {
    logger.info(`[${this.name}] ${message}`, data);
  }

  /**
   * Build a result object
   */
  protected buildResult(
    findings: ModuleFinding[],
    recommendations: Recommendation[],
    executionTime: number
  ): ModuleResult {
    const score = this.calculateScore(findings);
    const hasCritical = findings.some((f) => f.severity === "critical");
    const hasHigh = findings.some((f) => f.severity === "high");

    return {
      module: this.name,
      score,
      passed: !hasCritical && !hasHigh && score >= 70,
      findings,
      recommendations,
      executionTime,
    };
  }
}

/**
 * Agent interface for type safety
 */
export interface IAgent {
  analyze(evidence: EvidenceGraph): Promise<ModuleResult>;
}

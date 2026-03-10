/**
 * API service for communicating with Guardian Suite backend
 */

import axios from "axios";
import type { GuardianSuiteResult, AnalysisJob, DashboardStats } from "../types";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

/**
 * Health check
 */
export async function healthCheck(): Promise<{ status: string; timestamp: string }> {
  const response = await api.get("/health");
  return response.data;
}

/**
 * Trigger a new analysis
 */
export async function triggerAnalysis(params: {
  projectId: number;
  mrId: number;
  pipelineId?: number;
}): Promise<AnalysisJob> {
  const response = await api.post("/api/analyze", {
    projectId: params.projectId,
    mrId: params.mrId,
    pipelineId: params.pipelineId || 0,
    timestamp: new Date().toISOString(),
  });
  return response.data;
}

/**
 * Get analysis result by job ID
 */
export async function getAnalysisResult(jobId: string): Promise<AnalysisJob> {
  const response = await api.get(`/api/analyze/${jobId}`);
  return response.data;
}

/**
 * Get dashboard statistics
 * Note: This is a placeholder - implement based on your storage solution
 */
export async function getDashboardStats(): Promise<DashboardStats> {
  // TODO: Implement actual stats endpoint
  // For now, return mock data
  return {
    totalAnalyses: 142,
    passRate: 87,
    avgScore: 82,
    costSavingsYtd: 47000,
    vulnsBlocked: 23,
    complianceRate: 92,
  };
}

/**
 * Get recent analyses
 * Note: This is a placeholder - implement based on your storage solution
 */
export async function getRecentAnalyses(_limit = 10): Promise<GuardianSuiteResult[]> {
  // TODO: Implement actual endpoint with _limit parameter
  return [];
}

export default api;

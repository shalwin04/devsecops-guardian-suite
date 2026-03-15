/**
 * Report Generation API routes
 */

import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import type { GuardianSuiteResult, ModuleFinding } from "../../types/index.js";
import { logger } from "../../utils/logger.js";

const reportsRouter = new Hono();

// Generate report schema
const generateReportSchema = z.object({
  result: z.object({
    id: z.string(),
    mrId: z.number(),
    projectId: z.number(),
    timestamp: z.string(),
    overallScore: z.number(),
    status: z.enum(["passed", "warning", "blocked"]),
    moduleResults: z.record(z.unknown()),
    unifiedRecommendations: z.array(z.unknown()),
    executionTime: z.number(),
  }),
  format: z.enum(["html", "json", "markdown"]).optional().default("html"),
  includeDetails: z.boolean().optional().default(true),
});

/**
 * POST /api/reports/generate
 * Generate a detailed report from analysis results
 */
reportsRouter.post(
  "/generate",
  zValidator("json", generateReportSchema),
  async (c) => {
    const { result, format, includeDetails } = c.req.valid("json");

    logger.info("Generating report", { mrId: result.mrId, format });

    try {
      let report: string;

      switch (format) {
        case "html":
          report = generateHTMLReport(result as GuardianSuiteResult, includeDetails);
          break;
        case "markdown":
          report = generateMarkdownReport(result as GuardianSuiteResult, includeDetails);
          break;
        case "json":
        default:
          report = JSON.stringify(result, null, 2);
      }

      // Set appropriate content type
      if (format === "html") {
        c.header("Content-Type", "text/html");
      } else if (format === "markdown") {
        c.header("Content-Type", "text/markdown");
      } else {
        c.header("Content-Type", "application/json");
      }

      c.header("Content-Disposition", `attachment; filename="guardian-report-mr${result.mrId}.${format === "markdown" ? "md" : format}"`);

      return c.body(report);
    } catch (error) {
      logger.error("Failed to generate report", { error });
      return c.json({
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      }, 500);
    }
  }
);

/**
 * Generate HTML report
 */
function generateHTMLReport(result: GuardianSuiteResult, includeDetails: boolean): string {
  const statusColor = result.status === "passed" ? "#22c55e" : result.status === "warning" ? "#eab308" : "#ef4444";
  const statusEmoji = result.status === "passed" ? "✅" : result.status === "warning" ? "⚠️" : "❌";

  let html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Guardian Suite Report - MR #${result.mrId}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1f2937; background: #f9fafb; }
    .container { max-width: 1000px; margin: 0 auto; padding: 2rem; }
    .header { background: linear-gradient(135deg, #1e40af 0%, #3b82f6 100%); color: white; padding: 2rem; border-radius: 12px; margin-bottom: 2rem; }
    .header h1 { font-size: 1.5rem; margin-bottom: 0.5rem; }
    .header .subtitle { opacity: 0.9; }
    .score-badge { display: inline-flex; align-items: center; gap: 0.5rem; background: white; color: #1f2937; padding: 0.5rem 1rem; border-radius: 9999px; font-weight: 600; font-size: 1.25rem; }
    .status-badge { display: inline-block; padding: 0.25rem 0.75rem; border-radius: 9999px; font-size: 0.875rem; font-weight: 500; background: ${statusColor}20; color: ${statusColor}; }
    .card { background: white; border-radius: 12px; padding: 1.5rem; margin-bottom: 1rem; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
    .card h2 { font-size: 1.125rem; margin-bottom: 1rem; color: #374151; }
    .card h3 { font-size: 1rem; margin-bottom: 0.75rem; color: #4b5563; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 0.75rem; text-align: left; border-bottom: 1px solid #e5e7eb; }
    th { background: #f9fafb; font-weight: 600; color: #374151; }
    .severity-critical { color: #dc2626; font-weight: 600; }
    .severity-high { color: #ea580c; font-weight: 600; }
    .severity-medium { color: #ca8a04; }
    .severity-low { color: #65a30d; }
    .severity-info { color: #6b7280; }
    .finding { padding: 0.75rem; background: #f9fafb; border-radius: 8px; margin-bottom: 0.5rem; }
    .finding-title { font-weight: 500; }
    .finding-desc { font-size: 0.875rem; color: #6b7280; margin-top: 0.25rem; }
    .recommendation { padding: 0.75rem; border-left: 3px solid #3b82f6; background: #eff6ff; margin-bottom: 0.5rem; }
    .priority-immediate { border-color: #dc2626; background: #fef2f2; }
    .priority-short-term { border-color: #ea580c; background: #fff7ed; }
    .footer { text-align: center; color: #6b7280; font-size: 0.875rem; margin-top: 2rem; padding-top: 1rem; border-top: 1px solid #e5e7eb; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div style="display: flex; justify-content: space-between; align-items: start;">
        <div>
          <h1>🛡️ DevSecOps Guardian Suite Report</h1>
          <p class="subtitle">Merge Request #${result.mrId} | Project #${result.projectId}</p>
          <p class="subtitle" style="font-size: 0.875rem; margin-top: 0.5rem;">Generated: ${new Date(result.timestamp).toLocaleString()}</p>
        </div>
        <div style="text-align: right;">
          <div class="score-badge">Score: ${result.overallScore}/100</div>
          <div style="margin-top: 0.5rem;"><span class="status-badge">${statusEmoji} ${result.status.toUpperCase()}</span></div>
        </div>
      </div>
    </div>

    <div class="card">
      <h2>📊 Module Summary</h2>
      <table>
        <thead>
          <tr><th>Module</th><th>Score</th><th>Status</th><th>Findings</th></tr>
        </thead>
        <tbody>
`;

  for (const [name, moduleResult] of Object.entries(result.moduleResults)) {
    if (!moduleResult) continue;
    const modResult = moduleResult as { score: number; passed: boolean; findings: ModuleFinding[] };
    html += `
          <tr>
            <td style="text-transform: capitalize;">${name}</td>
            <td>${modResult.score}/100</td>
            <td>${modResult.passed ? "✅ Passed" : "❌ Failed"}</td>
            <td>${modResult.findings.length}</td>
          </tr>`;
  }

  html += `
        </tbody>
      </table>
    </div>
`;

  if (includeDetails) {
    // Critical Findings
    const allFindings = Object.values(result.moduleResults)
      .filter(Boolean)
      .flatMap((m) => (m as { findings: ModuleFinding[] }).findings);

    const criticalFindings = allFindings.filter((f) => f.severity === "critical");
    const highFindings = allFindings.filter((f) => f.severity === "high");

    if (criticalFindings.length > 0) {
      html += `
    <div class="card">
      <h2>🚨 Critical Findings (${criticalFindings.length})</h2>
`;
      for (const finding of criticalFindings) {
        html += `
      <div class="finding">
        <div class="finding-title"><span class="severity-critical">CRITICAL</span> ${finding.title}</div>
        <div class="finding-desc">${finding.description}</div>
      </div>`;
      }
      html += `
    </div>`;
    }

    if (highFindings.length > 0) {
      html += `
    <div class="card">
      <h2>⚠️ High Severity Findings (${highFindings.length})</h2>
`;
      for (const finding of highFindings.slice(0, 10)) {
        html += `
      <div class="finding">
        <div class="finding-title"><span class="severity-high">HIGH</span> ${finding.title}</div>
        <div class="finding-desc">${finding.description}</div>
      </div>`;
      }
      if (highFindings.length > 10) {
        html += `<p style="color: #6b7280; font-size: 0.875rem;">... and ${highFindings.length - 10} more</p>`;
      }
      html += `
    </div>`;
    }

    // Recommendations
    if (result.unifiedRecommendations.length > 0) {
      html += `
    <div class="card">
      <h2>💡 Recommendations</h2>
`;
      for (const rec of result.unifiedRecommendations as Array<{ priority: string; title: string; description: string }>) {
        html += `
      <div class="recommendation priority-${rec.priority}">
        <strong>[${rec.priority.toUpperCase()}]</strong> ${rec.title}
        <div style="font-size: 0.875rem; color: #4b5563; margin-top: 0.25rem;">${rec.description}</div>
      </div>`;
      }
      html += `
    </div>`;
    }
  }

  html += `
    <div class="footer">
      <p>Generated by DevSecOps Guardian Suite</p>
      <p>Analysis completed in ${(result.executionTime / 1000).toFixed(2)} seconds</p>
    </div>
  </div>
</body>
</html>`;

  return html;
}

/**
 * Generate Markdown report
 */
function generateMarkdownReport(result: GuardianSuiteResult, includeDetails: boolean): string {
  const statusEmoji = result.status === "passed" ? "✅" : result.status === "warning" ? "⚠️" : "❌";

  let md = `# 🛡️ DevSecOps Guardian Suite Report

**Merge Request:** #${result.mrId}
**Project:** #${result.projectId}
**Generated:** ${new Date(result.timestamp).toLocaleString()}
**Status:** ${statusEmoji} ${result.status.toUpperCase()}
**Overall Score:** ${result.overallScore}/100

---

## 📊 Module Summary

| Module | Score | Status | Findings |
|--------|-------|--------|----------|
`;

  for (const [name, moduleResult] of Object.entries(result.moduleResults)) {
    if (!moduleResult) continue;
    const modResult = moduleResult as { score: number; passed: boolean; findings: ModuleFinding[] };
    md += `| ${name} | ${modResult.score}/100 | ${modResult.passed ? "✅" : "❌"} | ${modResult.findings.length} |\n`;
  }

  if (includeDetails) {
    const allFindings = Object.values(result.moduleResults)
      .filter(Boolean)
      .flatMap((m) => (m as { findings: ModuleFinding[] }).findings);

    const criticalFindings = allFindings.filter((f) => f.severity === "critical");

    if (criticalFindings.length > 0) {
      md += `\n## 🚨 Critical Findings (${criticalFindings.length})\n\n`;
      for (const finding of criticalFindings) {
        md += `### ${finding.title}\n`;
        md += `- **Severity:** CRITICAL\n`;
        md += `- **Category:** ${finding.category}\n`;
        md += `- **Description:** ${finding.description}\n\n`;
      }
    }

    if (result.unifiedRecommendations.length > 0) {
      md += `\n## 💡 Recommendations\n\n`;
      for (const rec of result.unifiedRecommendations as Array<{ priority: string; title: string; description: string }>) {
        md += `- **[${rec.priority.toUpperCase()}]** ${rec.title}\n  ${rec.description}\n\n`;
      }
    }
  }

  md += `\n---\n\n_Generated by DevSecOps Guardian Suite | Analysis completed in ${(result.executionTime / 1000).toFixed(2)}s_\n`;

  return md;
}

export { reportsRouter };

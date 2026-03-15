/**
 * Test Script for Compliance and Security Guardian Agents
 * Run with: npx tsx src/test-agents.ts
 */

import type { EvidenceGraph, Finding } from "./types/index.js";
import { ComplianceAgent } from "./agents/compliance/index.js";
import { SecurityAgent } from "./agents/security/index.js";

// Mock evidence graph with realistic data
function createMockEvidence(): EvidenceGraph {
  const mockFindings: Finding[] = [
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
    {
      id: "SAST-003",
      severity: "low",
      title: "Information disclosure",
      description: "Stack trace exposed in error response",
      location: "src/tests/api.test.ts:78", // Test file - should be reduced
      cvssScore: 3.2,
    },
    {
      id: "DEP-001",
      severity: "critical",
      title: "Critical vulnerability in lodash",
      description: "Prototype pollution vulnerability CVE-2021-23337",
      location: "node_modules/lodash",
      cveId: "CVE-2021-23337",
      cvssScore: 9.8,
    },
  ];

  return {
    mrId: 123,
    pipelineId: 456,
    projectId: 789,
    timestamp: new Date().toISOString(),
    mrAuthor: "john.developer", // Same as one approver for testing self-approval
    artifacts: {
      sast: {
        passed: false,
        findings: mockFindings.filter((f) => f.id.startsWith("SAST")),
        score: 65,
        reportUrl: "https://gitlab.com/project/-/jobs/123/artifacts/sast-report.json",
      },
      dast: {
        passed: true,
        findings: [],
        score: 100,
      },
      sbom: {
        format: "cyclonedx",
        components: 142,
        vulnerabilities: 3,
        generatedAt: new Date().toISOString(),
      },
      containerScanning: undefined, // No container scanning, but Dockerfile changed
      dependencyScanning: {
        passed: false,
        findings: mockFindings.filter((f) => f.id.startsWith("DEP")),
        score: 50,
      },
      licenseCompliance: {
        compliant: false,
        licenses: [
          { name: "MIT", spdxId: "MIT", allowed: true },
          { name: "Apache-2.0", spdxId: "Apache-2.0", allowed: true },
          { name: "GPL-3.0", spdxId: "GPL-3.0", allowed: false }, // Disallowed
        ],
      },
      testCoverage: {
        percentage: 72, // Below 80% threshold
        linesCovered: 3600,
        linesTotal: 5000,
      },
    },
    codeChanges: {
      filesChanged: [
        "src/api/users.ts",
        "src/components/Profile.tsx",
        "Dockerfile", // Dockerfile changed, so container scanning should be required
        ".env.local", // Sensitive file!
        "credentials.json", // Sensitive file!
        "src/utils/config.ts",
      ],
      additions: 250,
      deletions: 45,
      languages: ["TypeScript", "JavaScript"],
      // Add diff with secrets for testing
      // Mock diff content with patterns that look like secrets (for testing secret scanner)
    // These are FAKE values designed to trigger the secret scanner patterns
    diff: `
diff --git a/src/config.ts b/src/config.ts
+// Example of bad practice - hardcoded secrets
+const apiKey = "sk_live_FAKE_TEST_KEY_DO_NOT_USE_1234";
+const awsAccessKey = "AKIAFAKETEST12345678";
+const dbPassword = "TestPassword123!";
+const token = "ghp_FakeTokenForTestingSecretScanner1234";
+export const config = {
+  secret: "fake-test-secret-value-12345678"
+};
`,
    },
    approvals: {
      required: 2,
      current: 1, // Not enough approvals
      approvers: [
        {
          username: "john.developer", // Same as MR author - self-approval!
          approvedAt: new Date().toISOString(),
          mfaEnabled: false, // MFA not enabled
        },
      ],
    },
    businessContext: {
      customerFacing: true,
      piiInvolved: true,
      sprint: 15,
      labels: ["payments", "user-data", "security-review"], // Has "payments" label
      milestone: "Q1-Release",
    },
  };
}

async function runTests() {
  console.log("=".repeat(80));
  console.log("DevSecOps Guardian Suite - Agent Test Script");
  console.log("=".repeat(80));
  console.log();

  const evidence = createMockEvidence();

  console.log("Test Evidence Summary:");
  console.log(`  MR ID: ${evidence.mrId}`);
  console.log(`  MR Author: ${evidence.mrAuthor}`);
  console.log(`  Files Changed: ${evidence.codeChanges.filesChanged.length}`);
  console.log(`  Business Context: Customer-facing=${evidence.businessContext.customerFacing}, PII=${evidence.businessContext.piiInvolved}`);
  console.log(`  Labels: ${evidence.businessContext.labels.join(", ")}`);
  console.log();

  // Test Compliance Agent
  console.log("-".repeat(80));
  console.log("COMPLIANCE GUARDIAN AGENT");
  console.log("-".repeat(80));
  console.log();

  try {
    const complianceAgent = new ComplianceAgent();
    const complianceResult = await complianceAgent.analyze(evidence);

    console.log(`Score: ${complianceResult.score}/100`);
    console.log(`Passed: ${complianceResult.passed}`);
    console.log(`Findings: ${complianceResult.findings.length}`);
    console.log(`Recommendations: ${complianceResult.recommendations.length}`);
    console.log(`Execution Time: ${complianceResult.executionTime}ms`);
    console.log();

    console.log("Findings by Severity:");
    const complianceBySeverity = complianceResult.findings.reduce(
      (acc, f) => {
        acc[f.severity] = (acc[f.severity] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>
    );
    for (const [severity, count] of Object.entries(complianceBySeverity)) {
      console.log(`  ${severity.toUpperCase()}: ${count}`);
    }
    console.log();

    console.log("Top 5 Findings:");
    for (const finding of complianceResult.findings.slice(0, 5)) {
      console.log(`  [${finding.severity.toUpperCase()}] ${finding.title}`);
      console.log(`    ID: ${finding.id}`);
      console.log(`    Category: ${finding.category}`);
      console.log();
    }

    console.log("Recommendations:");
    for (const rec of complianceResult.recommendations) {
      console.log(`  [${rec.priority.toUpperCase()}] ${rec.title}`);
      console.log(`    ${rec.description}`);
      console.log();
    }
  } catch (error) {
    console.error("Compliance Agent Error:", error);
  }

  // Test Security Agent
  console.log("-".repeat(80));
  console.log("SECURITY GUARDIAN AGENT");
  console.log("-".repeat(80));
  console.log();

  try {
    const securityAgent = new SecurityAgent();
    const securityResult = await securityAgent.analyze(evidence);

    console.log(`Score: ${securityResult.score}/100`);
    console.log(`Passed: ${securityResult.passed}`);
    console.log(`Findings: ${securityResult.findings.length}`);
    console.log(`Recommendations: ${securityResult.recommendations.length}`);
    console.log(`Execution Time: ${securityResult.executionTime}ms`);
    console.log();

    console.log("Findings by Severity:");
    const securityBySeverity = securityResult.findings.reduce(
      (acc, f) => {
        acc[f.severity] = (acc[f.severity] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>
    );
    for (const [severity, count] of Object.entries(securityBySeverity)) {
      console.log(`  ${severity.toUpperCase()}: ${count}`);
    }
    console.log();

    console.log("Findings by Category:");
    const securityByCategory = securityResult.findings.reduce(
      (acc, f) => {
        acc[f.category] = (acc[f.category] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>
    );
    for (const [category, count] of Object.entries(securityByCategory)) {
      console.log(`  ${category}: ${count}`);
    }
    console.log();

    console.log("All Findings with Risk Scores:");
    for (const finding of securityResult.findings) {
      const riskScore = (finding.evidence as Record<string, unknown>)?.riskScore;
      const adjustments = (finding.evidence as Record<string, unknown>)?.adjustments as string[] | undefined;
      const autoFix = (finding.evidence as Record<string, unknown>)?.autoFix;

      console.log(`  [${finding.severity.toUpperCase()}] ${finding.title}`);
      console.log(`    ID: ${finding.id}`);
      console.log(`    Category: ${finding.category}`);
      if (riskScore !== undefined) {
        console.log(`    Risk Score: ${riskScore}`);
      }
      if (adjustments && adjustments.length > 0) {
        console.log(`    Adjustments: ${adjustments.join(", ")}`);
      }
      console.log(`    Auto-fix Available: ${finding.autoFixAvailable}`);
      if (autoFix) {
        const fix = autoFix as { fixType: string; explanation: string };
        console.log(`    Fix Type: ${fix.fixType}`);
        console.log(`    Fix: ${fix.explanation.substring(0, 100)}...`);
      }
      console.log();
    }

    console.log("Recommendations:");
    for (const rec of securityResult.recommendations) {
      console.log(`  [${rec.priority.toUpperCase()}] ${rec.title}`);
      console.log(`    ${rec.description}`);
      console.log();
    }
  } catch (error) {
    console.error("Security Agent Error:", error);
  }

  console.log("=".repeat(80));
  console.log("Test Complete");
  console.log("=".repeat(80));
}

// Run tests
runTests().catch(console.error);

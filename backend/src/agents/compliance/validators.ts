/**
 * Compliance Validators
 * Individual validator functions for compliance checks
 */

import type { EvidenceGraph, ModuleFinding } from "../../types/index.js";

/**
 * Helper to create a ModuleFinding
 */
function createFinding(
  id: string,
  severity: ModuleFinding["severity"],
  title: string,
  description: string,
  category: string,
  autoFixAvailable = false,
  evidence?: Record<string, unknown>
): ModuleFinding {
  return {
    id: `compliance-${id}`,
    severity,
    title,
    description,
    category,
    autoFixAvailable,
    evidence,
  };
}

/**
 * Validate minimum approval count
 */
export function validateApprovals(evidence: EvidenceGraph): ModuleFinding[] {
  const findings: ModuleFinding[] = [];
  const { approvals } = evidence;

  if (!approvals) {
    findings.push(
      createFinding(
        "no-approval-data",
        "medium",
        "No approval data available",
        "Could not retrieve MR approval information",
        "approvals"
      )
    );
    return findings;
  }

  // Check minimum approvals (require at least 1)
  if (approvals.current < approvals.required) {
    findings.push(
      createFinding(
        "insufficient-approvals",
        "high",
        "Insufficient MR approvals",
        `MR requires ${approvals.required} approvals but has ${approvals.current}`,
        "approvals",
        false,
        { required: approvals.required, current: approvals.current }
      )
    );
  }

  // Check if there are no approvers at all
  if (approvals.required > 0 && approvals.approvers.length === 0) {
    findings.push(
      createFinding(
        "no-approvers",
        "high",
        "No approvers on MR",
        "Merge request has no approvals yet",
        "approvals"
      )
    );
  }

  return findings;
}

/**
 * Validate separation of duties - MR author should NOT be in approvers list
 */
export function validateSeparationOfDuties(evidence: EvidenceGraph): ModuleFinding[] {
  const findings: ModuleFinding[] = [];
  const { approvals, mrAuthor } = evidence;

  if (!mrAuthor) {
    // Cannot validate without author information
    return findings;
  }

  if (!approvals || !approvals.approvers) {
    return findings;
  }

  // Check if the MR author is also an approver
  const authorIsApprover = approvals.approvers.some(
    (approver) => approver.username.toLowerCase() === mrAuthor.toLowerCase()
  );

  if (authorIsApprover) {
    findings.push(
      createFinding(
        "self-approval",
        "critical",
        "Separation of duties violation",
        `MR author "${mrAuthor}" approved their own merge request`,
        "separation-of-duties",
        false,
        { author: mrAuthor }
      )
    );
  }

  return findings;
}

/**
 * Validate MFA status for all approvers
 */
export function validateMFA(evidence: EvidenceGraph): ModuleFinding[] {
  const findings: ModuleFinding[] = [];
  const { approvals } = evidence;

  if (!approvals || !approvals.approvers) {
    return findings;
  }

  // Find approvers without MFA enabled
  const nonMfaApprovers = approvals.approvers.filter(
    (approver) => approver.mfaEnabled !== true
  );

  if (nonMfaApprovers.length > 0) {
    const usernames = nonMfaApprovers.map((a) => a.username);
    findings.push(
      createFinding(
        "approvers-no-mfa",
        "medium",
        "Approvers without MFA",
        `${nonMfaApprovers.length} approver(s) do not have MFA enabled: ${usernames.join(", ")}`,
        "authentication",
        false,
        { approversWithoutMfa: usernames }
      )
    );
  }

  return findings;
}

/**
 * Validate SAST scan exists and passes
 */
export function validateSAST(evidence: EvidenceGraph): ModuleFinding[] {
  const findings: ModuleFinding[] = [];
  const { artifacts } = evidence;

  if (!artifacts) {
    findings.push(
      createFinding(
        "no-artifacts",
        "high",
        "No security artifacts found",
        "Pipeline did not produce security scan artifacts",
        "security-scans"
      )
    );
    return findings;
  }

  // Check if SAST exists
  if (!artifacts.sast) {
    findings.push(
      createFinding(
        "no-sast",
        "high",
        "SAST scan not performed",
        "Static Application Security Testing is required for compliance",
        "security-scans"
      )
    );
    return findings;
  }

  // Check if SAST passed
  if (!artifacts.sast.passed) {
    const findingsCount = artifacts.sast.findings?.length || 0;
    const criticalFindings = artifacts.sast.findings?.filter(
      (f) => f.severity === "critical"
    ).length || 0;

    findings.push(
      createFinding(
        "sast-failed",
        "critical",
        "SAST scan failed",
        `SAST found ${findingsCount} security issues (${criticalFindings} critical)`,
        "security-scans",
        true,
        {
          totalFindings: findingsCount,
          criticalFindings,
          findings: artifacts.sast.findings?.slice(0, 10), // Include first 10
        }
      )
    );
  }

  return findings;
}

/**
 * Validate DAST scan (recommended, medium severity if missing)
 */
export function validateDAST(evidence: EvidenceGraph): ModuleFinding[] {
  const findings: ModuleFinding[] = [];
  const { artifacts } = evidence;

  if (!artifacts) {
    return findings; // Already handled in validateSAST
  }

  // Check if DAST exists
  if (!artifacts.dast) {
    findings.push(
      createFinding(
        "no-dast",
        "medium",
        "DAST scan not performed",
        "Dynamic Application Security Testing is recommended for web applications",
        "security-scans"
      )
    );
    return findings;
  }

  // Check if DAST passed
  if (!artifacts.dast.passed) {
    const findingsCount = artifacts.dast.findings?.length || 0;
    findings.push(
      createFinding(
        "dast-failed",
        "high",
        "DAST scan failed",
        `DAST found ${findingsCount} security issues`,
        "security-scans",
        true,
        { findings: artifacts.dast.findings }
      )
    );
  }

  return findings;
}

/**
 * Validate SBOM exists and is in proper format (CycloneDX or SPDX)
 */
export function validateSBOM(evidence: EvidenceGraph): ModuleFinding[] {
  const findings: ModuleFinding[] = [];
  const { artifacts } = evidence;

  if (!artifacts) {
    return findings;
  }

  // Check if SBOM exists
  if (!artifacts.sbom) {
    findings.push(
      createFinding(
        "no-sbom",
        "medium",
        "SBOM not generated",
        "Software Bill of Materials is required for supply chain compliance",
        "sbom",
        true
      )
    );
    return findings;
  }

  // Validate SBOM format
  const validFormats = ["cyclonedx", "spdx"];
  if (!validFormats.includes(artifacts.sbom.format)) {
    findings.push(
      createFinding(
        "invalid-sbom-format",
        "medium",
        "Invalid SBOM format",
        `SBOM format "${artifacts.sbom.format}" is not recognized. Use CycloneDX or SPDX.`,
        "sbom",
        false,
        { format: artifacts.sbom.format }
      )
    );
  }

  // Check for vulnerabilities in SBOM
  if (artifacts.sbom.vulnerabilities > 0) {
    findings.push(
      createFinding(
        "sbom-vulnerabilities",
        "high",
        "SBOM contains vulnerable components",
        `SBOM reports ${artifacts.sbom.vulnerabilities} vulnerabilities in ${artifacts.sbom.components} components`,
        "sbom",
        true,
        {
          vulnerabilities: artifacts.sbom.vulnerabilities,
          components: artifacts.sbom.components,
        }
      )
    );
  }

  return findings;
}

/**
 * Validate test coverage meets threshold
 */
export function validateTestCoverage(
  evidence: EvidenceGraph,
  threshold = 80
): ModuleFinding[] {
  const findings: ModuleFinding[] = [];
  const coverage = evidence.artifacts?.testCoverage;

  if (!coverage) {
    findings.push(
      createFinding(
        "no-coverage",
        "medium",
        "No test coverage data",
        "Test coverage reporting is required for compliance",
        "testing"
      )
    );
    return findings;
  }

  if (coverage.percentage < threshold) {
    const severity: ModuleFinding["severity"] = coverage.percentage < 50 ? "high" : "medium";
    findings.push(
      createFinding(
        "low-coverage",
        severity,
        "Test coverage below threshold",
        `Test coverage is ${coverage.percentage}% (minimum ${threshold}% required)`,
        "testing",
        false,
        {
          currentCoverage: coverage.percentage,
          requiredCoverage: threshold,
          linesCovered: coverage.linesCovered,
          linesTotal: coverage.linesTotal,
        }
      )
    );
  }

  return findings;
}

/**
 * Validate license compliance
 */
export function validateLicenseCompliance(evidence: EvidenceGraph): ModuleFinding[] {
  const findings: ModuleFinding[] = [];
  const licenseData = evidence.artifacts?.licenseCompliance;

  if (!licenseData) {
    findings.push(
      createFinding(
        "no-license-data",
        "low",
        "No license compliance data",
        "License compliance checking is recommended",
        "licensing"
      )
    );
    return findings;
  }

  // Check overall compliance
  if (!licenseData.compliant) {
    findings.push(
      createFinding(
        "license-non-compliant",
        "high",
        "License compliance failed",
        "One or more dependencies use disallowed licenses",
        "licensing"
      )
    );
  }

  // Find disallowed licenses
  const disallowedLicenses = licenseData.licenses.filter((l) => !l.allowed);
  if (disallowedLicenses.length > 0) {
    const licenseNames = disallowedLicenses.map((l) => l.name).join(", ");
    findings.push(
      createFinding(
        "disallowed-licenses",
        "high",
        "Disallowed licenses detected",
        `Found ${disallowedLicenses.length} disallowed license(s): ${licenseNames}`,
        "licensing",
        false,
        {
          disallowedLicenses: disallowedLicenses.map((l) => ({
            name: l.name,
            spdxId: l.spdxId,
          })),
        }
      )
    );
  }

  return findings;
}

/**
 * Validate container scanning if Dockerfile is in changed files
 */
export function validateContainerScanning(evidence: EvidenceGraph): ModuleFinding[] {
  const findings: ModuleFinding[] = [];
  const { codeChanges, artifacts } = evidence;

  if (!codeChanges || !codeChanges.filesChanged) {
    return findings;
  }

  // Check if any Dockerfile is in changed files
  const hasDockerfile = codeChanges.filesChanged.some((file) => {
    const lowerFile = file.toLowerCase();
    return (
      lowerFile === "dockerfile" ||
      lowerFile.endsWith("/dockerfile") ||
      lowerFile.includes("dockerfile.") ||
      lowerFile.endsWith(".dockerfile")
    );
  });

  if (!hasDockerfile) {
    // No Dockerfile changed, no container scanning required
    return findings;
  }

  // Dockerfile is in changed files, container scanning is required
  if (!artifacts?.containerScanning) {
    findings.push(
      createFinding(
        "no-container-scan",
        "high",
        "Container scanning required",
        "Dockerfile was modified but container scanning was not performed",
        "security-scans"
      )
    );
    return findings;
  }

  // Check if container scanning passed
  if (!artifacts.containerScanning.passed) {
    const findingsCount = artifacts.containerScanning.findings?.length || 0;
    findings.push(
      createFinding(
        "container-scan-failed",
        "high",
        "Container scan failed",
        `Container scan found ${findingsCount} vulnerabilities`,
        "security-scans",
        true,
        { findings: artifacts.containerScanning.findings }
      )
    );
  }

  return findings;
}

/**
 * Run all validators and return combined findings
 */
export function runAllValidators(
  evidence: EvidenceGraph,
  options: { coverageThreshold?: number } = {}
): ModuleFinding[] {
  const allFindings: ModuleFinding[] = [];

  allFindings.push(...validateApprovals(evidence));
  allFindings.push(...validateSeparationOfDuties(evidence));
  allFindings.push(...validateMFA(evidence));
  allFindings.push(...validateSAST(evidence));
  allFindings.push(...validateDAST(evidence));
  allFindings.push(...validateSBOM(evidence));
  allFindings.push(...validateTestCoverage(evidence, options.coverageThreshold));
  allFindings.push(...validateLicenseCompliance(evidence));
  allFindings.push(...validateContainerScanning(evidence));

  return allFindings;
}

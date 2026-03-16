/**
 * Secret Scanner
 * Detects hardcoded secrets and sensitive files
 */

import type { EvidenceGraph, ModuleFinding } from "../../types/index.js";

/**
 * Secret pattern definition
 */
interface SecretPattern {
  name: string;
  pattern: RegExp;
  severity: ModuleFinding["severity"];
  description: string;
}

/**
 * Sensitive file pattern definition
 */
interface SensitiveFilePattern {
  name: string;
  patterns: string[];
  severity: ModuleFinding["severity"];
  description: string;
}

export class SecretScanner {
  /**
   * Patterns for detecting secrets in code
   */
  private secretPatterns: SecretPattern[] = [
    {
      name: "AWS Access Key",
      pattern: /AKIA[0-9A-Z]{16}/g,
      severity: "critical",
      description: "AWS Access Key ID detected",
    },
    {
      name: "AWS Secret Key",
      pattern: /aws_secret_access_key\s*=\s*["']?[A-Za-z0-9/+=]{40}/gi,
      severity: "critical",
      description: "AWS Secret Access Key detected",
    },
    {
      name: "GitHub Token",
      pattern: /ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{82}/g,
      severity: "critical",
      description: "GitHub personal access token detected",
    },
    {
      name: "Stripe Secret Key",
      pattern: /sk_live_[A-Za-z0-9]{24,}/g,
      severity: "critical",
      description: "Stripe live secret key detected",
    },
    {
      name: "Generic API Key",
      pattern: /api[_-]?key\s*[:=]\s*["']?[A-Za-z0-9_\-]{20,}/gi,
      severity: "high",
      description: "Potential API key detected",
    },
    {
      name: "Generic Password",
      pattern: /password\s*[:=]\s*["'][^"']{8,}["']/gi,
      severity: "critical",
      description: "Hardcoded password detected",
    },
    {
      name: "Private Key Header",
      pattern: /-----BEGIN (RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/g,
      severity: "critical",
      description: "Private key detected",
    },
    {
      name: "Generic Secret",
      pattern: /secret\s*[:=]\s*["'][^"']{8,}["']/gi,
      severity: "high",
      description: "Potential hardcoded secret detected",
    },
    {
      name: "Slack Token",
      pattern: /xox[baprs]-[A-Za-z0-9-]{10,}/g,
      severity: "critical",
      description: "Slack token detected",
    },
    {
      name: "JWT Token",
      pattern: /eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,
      severity: "high",
      description: "JWT token detected in code",
    },
  ];

  /**
   * Patterns for detecting sensitive files
   */
  private sensitiveFilePatterns: SensitiveFilePattern[] = [
    {
      name: "Environment File",
      patterns: [".env", ".env.local", ".env.production", ".env.staging", ".env.development"],
      severity: "critical",
      description: "Environment file containing secrets should not be committed",
    },
    {
      name: "Credentials File",
      patterns: ["credentials.json", "credentials.yml", "credentials.yaml"],
      severity: "critical",
      description: "Credentials file should not be committed",
    },
    {
      name: "SSH Private Key",
      patterns: ["id_rsa", "id_dsa", "id_ed25519", "id_ecdsa"],
      severity: "critical",
      description: "SSH private key should not be committed",
    },
    {
      name: "Certificate/Key File",
      patterns: [".pem", ".key", ".p12", ".pfx", ".jks"],
      severity: "critical",
      description: "Private key or certificate file should not be committed",
    },
    {
      name: "AWS Credentials",
      patterns: [".aws/credentials", "aws_credentials"],
      severity: "critical",
      description: "AWS credentials file should not be committed",
    },
    {
      name: "Secrets File",
      patterns: ["secrets.json", "secrets.yml", "secrets.yaml", "secrets.env"],
      severity: "critical",
      description: "Secrets file should not be committed",
    },
    {
      name: "Kubernetes Config",
      patterns: ["kubeconfig", ".kube/config"],
      severity: "critical",
      description: "Kubernetes config with credentials should not be committed",
    },
  ];

  /**
   * Scan evidence for secrets
   */
  scan(evidence: EvidenceGraph): ModuleFinding[] {
    const findings: ModuleFinding[] = [];

    // Scan for sensitive files
    findings.push(...this.scanForSensitiveFiles(evidence));

    // Scan diff content for secret patterns
    findings.push(...this.scanDiffForSecrets(evidence));

    return findings;
  }

  /**
   * Scan changed files for sensitive file patterns
   */
  private scanForSensitiveFiles(evidence: EvidenceGraph): ModuleFinding[] {
    const findings: ModuleFinding[] = [];
    const filesChanged = evidence.codeChanges?.filesChanged || [];

    for (const file of filesChanged) {
      const lowerFile = file.toLowerCase();
      const fileName = lowerFile.split("/").pop() || lowerFile;

      for (const sensitivePattern of this.sensitiveFilePatterns) {
        const isMatch = sensitivePattern.patterns.some((pattern) => {
          // Check exact match
          if (fileName === pattern) return true;
          // Check if file ends with pattern (for extensions)
          if (pattern.startsWith(".") && lowerFile.endsWith(pattern)) return true;
          // Check if path contains pattern
          if (lowerFile.includes(pattern)) return true;
          return false;
        });

        if (isMatch) {
          findings.push(
            this.createFinding(
              `sensitive-file-${this.sanitizeId(file)}`,
              sensitivePattern.severity,
              `${sensitivePattern.name} detected`,
              `${sensitivePattern.description}: "${file}"`,
              "secrets",
              true,
              {
                file,
                patternName: sensitivePattern.name,
                suggestion: "Move secrets to environment variables and add file to .gitignore",
              }
            )
          );
          break; // Only report once per file
        }
      }
    }

    return findings;
  }

  /**
   * Scan diff content for secret patterns
   */
  private scanDiffForSecrets(evidence: EvidenceGraph): ModuleFinding[] {
    const findings: ModuleFinding[] = [];
    const diff = evidence.codeChanges?.diff;

    if (!diff) {
      return findings;
    }

    // Track which patterns we've found to avoid duplicates
    const foundPatterns = new Set<string>();

    for (const secretPattern of this.secretPatterns) {
      // Reset regex state
      secretPattern.pattern.lastIndex = 0;

      const matches = diff.matchAll(secretPattern.pattern);

      for (const match of matches) {
        // Create unique key for this match
        const matchKey = `${secretPattern.name}-${match.index}`;

        if (!foundPatterns.has(matchKey)) {
          foundPatterns.add(matchKey);

          // Extract context around the match
          const context = this.extractContext(diff, match.index || 0, 50);
          const lineNumber = this.getLineNumber(diff, match.index || 0);

          findings.push(
            this.createFinding(
              `secret-${this.sanitizeId(secretPattern.name)}-${match.index}`,
              secretPattern.severity,
              `${secretPattern.name} found in code`,
              secretPattern.description,
              "secrets",
              true,
              {
                patternName: secretPattern.name,
                lineNumber,
                context: this.redactSecret(context, match[0]),
                suggestion: "Replace with environment variable: process.env.VARIABLE_NAME",
              }
            )
          );
        }
      }
    }

    return findings;
  }

  /**
   * Extract context around a match position
   */
  private extractContext(text: string, position: number, contextLength: number): string {
    const start = Math.max(0, position - contextLength);
    const end = Math.min(text.length, position + contextLength);
    return text.substring(start, end);
  }

  /**
   * Get line number for a position in text
   */
  private getLineNumber(text: string, position: number): number {
    const beforeMatch = text.substring(0, position);
    return (beforeMatch.match(/\n/g) || []).length + 1;
  }

  /**
   * Redact secret value in context for safe logging
   */
  private redactSecret(context: string, secret: string): string {
    if (secret.length <= 8) {
      return context.replace(secret, "[REDACTED]");
    }
    const prefix = secret.substring(0, 4);
    const suffix = secret.substring(secret.length - 4);
    return context.replace(secret, `${prefix}...[REDACTED]...${suffix}`);
  }

  /**
   * Sanitize string for use as ID
   */
  private sanitizeId(str: string): string {
    return str
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");
  }

  /**
   * Create a ModuleFinding
   */
  private createFinding(
    id: string,
    severity: ModuleFinding["severity"],
    title: string,
    description: string,
    category: string,
    autoFixAvailable: boolean,
    evidence?: Record<string, unknown>
  ): ModuleFinding {
    return {
      id: `security-${id}`,
      severity,
      title,
      description,
      category,
      autoFixAvailable,
      evidence,
    };
  }

  /**
   * Get all supported secret patterns (for documentation/testing)
   */
  getSecretPatterns(): string[] {
    return this.secretPatterns.map((p) => p.name);
  }

  /**
   * Get all sensitive file patterns (for documentation/testing)
   */
  getSensitiveFilePatterns(): string[] {
    return this.sensitiveFilePatterns.map((p) => p.name);
  }
}

# Compliance Guardian Module

> Automates quarterly $100K+ audit prep with policy-as-code compliance checking.

---

## Why It Matters

- Quarterly audits cost **$100K+/team** in manual effort
- EU AI Act enforcement starts **Q2 2026**
- GitLab's Compliance Framework has known limitations (Issue #416104)
- Manual compliance checks are error-prone and inconsistent

---

## Features

| Feature | What It Does | Business Impact |
|---------|--------------|-----------------|
| **Policy-as-Code** | `.compliance/pci-dss.yml` → machine checks | Zero config drift |
| **SOD Detection** | Flags "dev approves own security MR" | Auditor love |
| **PDF Reports** | `PCI-Q1-2026-Report.pdf` w/ evidence links | 80% audit time cut |
| **MR Gating** | Blocks non-compliant merges | Compliance-driven releases |
| **Evidence Collection** | Auto-gathers artifacts for audit trail | Instant audit readiness |
| **Trend Analysis** | Tracks compliance over time | Proactive gap detection |

---

## Supported Frameworks

### Built-in Policies
- **PCI-DSS 4.0** - Payment Card Industry Data Security Standard
- **GDPR** - General Data Protection Regulation
- **SOC2** - System and Organization Controls
- **HIPAA** - Health Insurance Portability and Accountability Act
- **ISO 27001** - Information Security Management

### Custom Policies
Create your own policies in `.compliance/custom.yml`

---

## Policy Schema

```yaml
# .compliance/pci-dss.yml
framework: pci-dss
version: "4.0"
requirements:

  req-6.3.1:  # Secure development
    name: "Code Review Required"
    severity: critical
    checks:
      - type: mr_approvals
        operator: ">="
        value: 2
        message: "At least 2 approvals required"
      - type: sast_passed
        value: true
        message: "SAST scan must pass"

  req-6.4.2:  # Security testing
    name: "Dynamic Testing"
    severity: high
    checks:
      - type: dast_coverage
        operator: ">="
        value: 80
        unit: percent
        message: "DAST coverage must be >= 80%"

  req-8.3.1:  # Strong authentication
    name: "MFA for Access"
    severity: critical
    checks:
      - type: author_mfa_enabled
        value: true
        message: "MR author must have MFA enabled"

  req-10.2.1:  # Audit trails
    name: "Audit Logging"
    severity: high
    checks:
      - type: pipeline_artifacts_retained
        operator: ">="
        value: 90
        unit: days
        message: "Artifacts must be retained for 90+ days"
```

---

## Check Types

| Check Type | Description | Example |
|------------|-------------|---------|
| `mr_approvals` | Number of MR approvals | `>= 2` |
| `sast_passed` | SAST scan passed | `true` |
| `dast_passed` | DAST scan passed | `true` |
| `dast_coverage` | DAST coverage percentage | `>= 80` |
| `sbom_generated` | SBOM artifact exists | `true` |
| `author_mfa_enabled` | Author has MFA enabled | `true` |
| `approvers_unique` | No self-approval | `true` |
| `code_owners_approved` | CODEOWNERS rules followed | `true` |
| `secrets_scan_passed` | No secrets detected | `true` |
| `license_compliant` | All licenses approved | `true` |
| `pipeline_artifacts_retained` | Artifact retention period | `>= 90` days |
| `protected_branch` | Target is protected branch | `true` |

---

## Separation of Duties (SOD) Detection

Automatically detects and flags:

1. **Self-Approval**: Developer approving their own MR
2. **Role Conflicts**: Security team member bypassing security checks
3. **Insufficient Reviewers**: Same team members always reviewing
4. **Approval Fatigue**: Approvals happening too quickly

```yaml
sod_rules:
  - name: "No Self Approval"
    condition: "approver != author"
    severity: critical

  - name: "Cross-Team Review"
    condition: "approver.team != author.team"
    severity: high

  - name: "Security Review Required"
    condition: "changes.includes('security/') implies approver.role == 'security'"
    severity: critical
```

---

## PDF Report Generation

### Report Contents
1. **Executive Summary** - Overall compliance score, trend
2. **Framework Status** - Per-requirement breakdown
3. **Evidence Links** - Direct links to MRs, pipelines, artifacts
4. **Violations** - Detailed list with remediation steps
5. **SOD Analysis** - Separation of duties compliance
6. **Audit Trail** - Timestamp of all checks

### Triggering Reports
```bash
@guardian report pci-dss           # Generate PCI-DSS report
@guardian report all               # Generate all framework reports
@guardian report --quarter Q1-2026 # Specific time period
```

### Report Output
```
📄 PCI-DSS-Compliance-Q1-2026.pdf
├── Generated: 2026-03-10T14:30:00Z
├── Period: 2026-01-01 to 2026-03-31
├── Overall Score: 94%
├── Requirements Met: 47/50
└── Evidence Items: 312
```

---

## MR Gating Logic

```python
def should_block_mr(compliance_result):
    # Block if any critical requirement fails
    if any(r.severity == 'critical' and not r.passed
           for r in compliance_result.requirements):
        return True, "Critical compliance violation"

    # Block if overall score below threshold
    if compliance_result.score < 70:
        return True, f"Compliance score {compliance_result.score}% < 70%"

    # Warn but allow if only high-severity issues
    if compliance_result.score < 90:
        return False, f"Warning: Compliance score {compliance_result.score}%"

    return False, "Compliant"
```

---

## Integration with Evidence Graph

```json
{
  "compliance": {
    "frameworks": {
      "pci-dss": {
        "score": 94,
        "requirements": {
          "req-6.3.1": { "passed": true, "evidence": ["mr-123-approvals"] },
          "req-6.4.2": { "passed": false, "evidence": ["dast-report-456"] }
        }
      }
    },
    "sod_violations": [],
    "report_generated": "2026-03-10T14:30:00Z"
  }
}
```

---

## Configuration

```yaml
# In guardian-suite.yml
modules:
  compliance:
    enabled: true
    frameworks:
      - pci-dss
      - gdpr
      - soc2
    settings:
      block_on_critical: true
      minimum_score: 70
      auto_report: quarterly
      report_format: pdf
      evidence_retention_days: 365
      sod_detection: true
```

---

## Metrics & KPIs

| Metric | Description | Target |
|--------|-------------|--------|
| Compliance Score | Overall framework compliance | > 90% |
| Time to Compliance | Days to resolve violations | < 5 days |
| Audit Prep Time | Hours spent on audit prep | < 4 hours |
| SOD Violations | Separation of duties issues | 0 |
| Report Generation Time | Time to generate PDF | < 30s |

---

## Sample Output

### MR Comment
```markdown
## 🛡️ Compliance Guardian Report

**Overall Score**: 82/100 ⚠️

### PCI-DSS 4.0
| Requirement | Status | Details |
|-------------|--------|---------|
| 6.3.1 Code Review | ✅ Pass | 2/2 approvals |
| 6.4.2 DAST Testing | ❌ Fail | 78% < 80% required |
| 8.3.1 MFA | ✅ Pass | Author MFA enabled |

### Action Required
- [ ] Increase DAST coverage to 80%+

📄 [Full Report](./compliance/PCI-DSS-Report.pdf)
```

---

## Error Handling

| Error | Cause | Resolution |
|-------|-------|------------|
| `POLICY_NOT_FOUND` | Missing `.compliance/*.yml` | Add policy file |
| `INVALID_POLICY_SYNTAX` | YAML syntax error | Validate YAML |
| `ARTIFACT_UNAVAILABLE` | Security scan not run | Ensure pipeline includes scans |
| `API_RATE_LIMITED` | Too many GitLab API calls | Implement backoff |

---

## Roadmap

- [ ] **v0.2**: AI-powered policy suggestions based on industry
- [ ] **v0.3**: Automated remediation MRs for common violations
- [ ] **v0.4**: Integration with external GRC tools (ServiceNow, etc.)
- [ ] **v0.5**: Natural language policy definitions

# Security Guardian Module

> Smart vulnerability triage beyond GitLab Security Analyst with reachability analysis and auto-fix generation.

---

## Why It Matters

- **49%** of security pros say developers ignore security fixes
- Supply chain attacks up **300%** since 2024
- CVSS alone produces **60% false positives**
- GitLab's SBOM adoption at only **21%**

---

## Features

| Feature | What It Does | Business Impact |
|---------|--------------|-----------------|
| **Smart Triage** | Reachability analysis → auto-dismiss FP | 70% noise reduction |
| **Business Risk Scoring** | CVSS + business context → true risk | Devs actually trust it |
| **Auto-Fix MRs** | Generates fix + test + docs | Zero context switch |
| **SBOM Guardian** | Auto-generates + validates deps | Fixes 79% adoption gap |
| **Exploit Prediction** | ML-based exploitability scoring | Focus on real threats |
| **Supply Chain Analysis** | Transitive dependency tracking | Catch hidden risks |

---

## Vulnerability Triage Logic

### Traditional Approach (Broken)
```
Vuln Found → CVSS Score → Alert Developer → Ignored
```

### Guardian Approach (Smart)
```
Vuln Found → Reachability Analysis → Business Context → Risk Score → Auto-Action
```

### Reachability Analysis

```python
def analyze_reachability(vulnerability, codebase):
    """
    Determine if vulnerable code is actually reachable.
    """
    vuln_function = vulnerability.affected_function

    # Build call graph from entry points
    entry_points = find_entry_points(codebase)  # APIs, handlers, etc.
    call_graph = build_call_graph(codebase)

    # Check if vulnerable function is reachable
    for entry in entry_points:
        if is_path_exists(call_graph, entry, vuln_function):
            return ReachabilityResult(
                reachable=True,
                path=get_path(call_graph, entry, vuln_function),
                entry_point=entry
            )

    return ReachabilityResult(reachable=False)
```

### Business Context Factors

| Factor | Impact on Risk Score |
|--------|---------------------|
| Customer-facing endpoint | +30 |
| Internal-only endpoint | -20 |
| Authentication required | -15 |
| Rate limited | -10 |
| Production environment | +25 |
| Staging/Dev environment | -25 |
| PII data involved | +40 |
| Financial data involved | +50 |

---

## Risk Score Calculation

```python
def calculate_risk_score(vulnerability, context):
    base_score = vulnerability.cvss_score * 10  # 0-100

    # Reachability modifier
    if not context.reachability.reachable:
        base_score *= 0.3  # 70% reduction

    # Business context modifiers
    if context.customer_facing:
        base_score *= 1.3
    if context.internal_only:
        base_score *= 0.7
    if context.auth_required:
        base_score *= 0.85
    if context.pii_involved:
        base_score *= 1.4

    # Exploitability factors
    if vulnerability.exploit_available:
        base_score *= 1.5
    if vulnerability.exploit_active:
        base_score *= 2.0

    return min(100, max(0, base_score))
```

### Risk Categories

| Score | Category | Action |
|-------|----------|--------|
| 80-100 | CRITICAL | Block MR, immediate fix required |
| 60-79 | HIGH | Block MR, fix within sprint |
| 40-59 | MEDIUM | Warning, fix within milestone |
| 20-39 | LOW | Informational, backlog item |
| 0-19 | NEGLIGIBLE | Auto-dismiss, log only |

---

## Auto-Fix Generation

### Supported Fix Types

1. **Dependency Updates**
   ```yaml
   vulnerability: CVE-2024-1234
   fix_type: dependency_update
   current: "lodash@4.17.20"
   fixed: "lodash@4.17.21"
   breaking_changes: false
   ```

2. **Code Patches**
   ```yaml
   vulnerability: SQL_INJECTION
   fix_type: code_patch
   file: "src/db/queries.py"
   change: "Use parameterized queries"
   diff: |
     - cursor.execute(f"SELECT * FROM users WHERE id = {user_id}")
     + cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))
   ```

3. **Configuration Changes**
   ```yaml
   vulnerability: INSECURE_CONFIG
   fix_type: config_change
   file: "config/security.yml"
   change: "Enable HTTPS redirect"
   ```

### Generated MR Structure

```
fix/security-CVE-2024-1234
├── Updated dependencies (package.json, yarn.lock)
├── Code patches (if applicable)
├── Test updates
├── Documentation updates
└── MR description with:
    ├── Vulnerability details
    ├── Risk analysis
    ├── Fix explanation
    └── Verification steps
```

---

## SBOM Guardian

### Features
- Auto-generates SBOM in CycloneDX/SPDX format
- Validates existing SBOMs for completeness
- Tracks transitive dependencies
- Monitors for new vulnerabilities in dependencies

### SBOM Output
```json
{
  "bomFormat": "CycloneDX",
  "specVersion": "1.5",
  "components": [
    {
      "type": "library",
      "name": "lodash",
      "version": "4.17.21",
      "purl": "pkg:npm/lodash@4.17.21",
      "vulnerabilities": [],
      "licenses": ["MIT"]
    }
  ]
}
```

---

## Integration with Evidence Graph

```json
{
  "security": {
    "vulnerabilities": [
      {
        "id": "CVE-2024-1234",
        "cvss": 7.5,
        "risk_score": 23,
        "reachable": false,
        "business_context": {
          "endpoint": "/internal/admin",
          "customer_facing": false
        },
        "action": "auto_dismissed",
        "reason": "Unreachable code path, internal endpoint"
      }
    ],
    "sbom": {
      "generated": true,
      "components": 142,
      "vulnerabilities": 3
    },
    "overall_score": 85
  }
}
```

---

## Configuration

```yaml
# In guardian-suite.yml
modules:
  security:
    enabled: true
    settings:
      reachability_analysis: true
      business_context: true
      auto_dismiss_threshold: 20
      auto_fix_enabled: true
      auto_fix_types:
        - dependency_update
        - config_change
      sbom_generation: true
      sbom_format: cyclonedx
      block_on_critical: true
      block_on_high: true
      notify_on_medium: true
```

---

## Sample Outputs

### Auto-Dismiss Comment
```markdown
## 🔒 Security Guardian: Vulnerability Auto-Dismissed

**CVE-2024-1234** (CVSS 7.5 → Risk Score 23/100)

### Why Dismissed
- ❌ **Not Reachable**: Vulnerable function `processPayment()` has no call path from any entry point
- 📍 **Internal Only**: Endpoint `/internal/admin` requires VPN access
- 🔐 **Auth Required**: Requires admin authentication

### Evidence
- Call graph analysis: No path from entry points
- Endpoint classification: Internal (line 45, routes.py)

*This vulnerability has been logged but will not block the MR.*
```

### Critical Alert Comment
```markdown
## 🚨 Security Guardian: CRITICAL Vulnerability

**CVE-2024-5678** (CVSS 9.8 → Risk Score 98/100)

### Why Critical
- ✅ **Reachable**: Call path: `handleLogin() → validateInput() → vulnerable_code()`
- 🌐 **Customer Facing**: Endpoint `/api/auth/login`
- 💳 **PII Involved**: Processes user credentials
- ⚡ **Active Exploit**: Exploit available in the wild

### Required Action
This MR is **BLOCKED** until resolved.

**Auto-Fix Available**: [MR #456 - Fix CVE-2024-5678](./mr/456)

### Remediation Steps
1. Review auto-generated fix MR
2. Run security tests
3. Merge fix MR first
4. Re-run this pipeline
```

---

## Metrics & KPIs

| Metric | Description | Target |
|--------|-------------|--------|
| False Positive Rate | % of dismissed vulns that were real | < 5% |
| Mean Time to Remediation | Hours to fix critical vulns | < 4 hours |
| Auto-Fix Success Rate | % of auto-fixes that work | > 90% |
| SBOM Coverage | % of deps in SBOM | 100% |
| Noise Reduction | % of alerts dismissed | > 70% |

---

## Roadmap

- [ ] **v0.2**: ML-based exploit prediction
- [ ] **v0.3**: Integration with threat intelligence feeds
- [ ] **v0.4**: Runtime vulnerability correlation (APM data)
- [ ] **v0.5**: AI-powered code review for security patterns

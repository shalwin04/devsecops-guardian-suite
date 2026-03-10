# Context Reference

> Quick reference for understanding and contributing to DevSecOps Guardian Suite.
> Use this file to quickly pull context when working on any part of the project.

---

## Project Identity

```yaml
Name: DevSecOps Guardian Suite
Type: GitLab Duo Agent Platform Multi-Agent System
Hackathon: GitLab AI Hackathon 2026 (gitlab.devpost.com)
Core Concept: 5 parallel modules sharing an Evidence Graph
Deployment: Single YAML file (~250 lines)
```

---

## Architecture Quick Reference

### Data Flow
```
MR/Pipeline Event
       ↓
Data Aggregator (builds Evidence Graph)
       ↓
┌──────┼──────┐──────┬──────┐
↓      ↓      ↓      ↓      ↓
Compliance  Security  Cost  Perf  Planning
       ↓      ↓      ↓      ↓      ↓
       └──────┴──────┴──────┴──────┘
                    ↓
           Unified Decision Engine
                    ↓
        Actions (Block/Fix/Report/Notify)
```

### Evidence Graph Schema
```json
{
  "mr_id": "number",
  "pipeline_id": "number",
  "artifacts": {
    "sast": "SAST scan results",
    "dast": "DAST scan results",
    "sbom": "Software Bill of Materials",
    "container_scanning": "Container vulnerabilities",
    "dependency_scanning": "Dependency vulnerabilities",
    "license_compliance": "License findings"
  },
  "code_changes": {
    "files_changed": ["array of paths"],
    "diff_stats": { "additions": 0, "deletions": 0 },
    "languages": ["array of languages"]
  },
  "approvals": {
    "required": "number",
    "current": "number",
    "approvers": ["array of usernames"]
  },
  "business_context": {
    "customer_facing": "boolean",
    "sprint": "number",
    "labels": ["array of labels"],
    "milestone": "string"
  },
  "history": {
    "previous_scores": ["array of past Guardian scores"],
    "recurrent_issues": ["patterns detected"]
  }
}
```

---

## Module Quick Reference

### 1. Compliance Guardian
- **Trigger**: MR opened, pipeline complete
- **Input**: Evidence Graph + `.compliance/*.yml` policies
- **Output**: Compliance score, PDF reports, MR blocking
- **Key Files**: `src/agents/compliance/`, `.compliance/`

### 2. Security Guardian
- **Trigger**: Security scan complete
- **Input**: SAST/DAST/SBOM + reachability analysis
- **Output**: Triaged vulns, auto-fix MRs, risk scores
- **Key Files**: `src/agents/security/`

### 3. Cost Guardian
- **Trigger**: Pipeline complete
- **Input**: Pipeline metrics, job durations, runner usage
- **Output**: Optimization suggestions, cost savings
- **Key Files**: `src/agents/cost/`

### 4. Performance Guardian
- **Trigger**: MR opened, benchmarks complete
- **Input**: Benchmark artifacts, baseline comparisons
- **Output**: Regression alerts, perf fix MRs
- **Key Files**: `src/agents/performance/`

### 5. Planning Guardian
- **Trigger**: Issue/Epic created, MR opened
- **Input**: Issue descriptions, sprint data, team capacity
- **Output**: Story breakdown, assignments, scope alerts
- **Key Files**: `src/agents/planning/`

---

## Key Design Decisions

### Why Shared Evidence Graph?
- Eliminates duplicate API calls
- Enables cross-module correlation
- Single source of truth
- 70% reduction in processing time

### Why Parallel Module Execution?
- 30s total analysis vs 150s sequential
- Independent failure domains
- Scalable to N modules

### Why Policy-as-Code?
- Version controlled compliance
- Audit trail in git history
- Easy customization per team

---

## GitLab API Endpoints Used

```yaml
# MR Data
GET /projects/:id/merge_requests/:mr_iid
GET /projects/:id/merge_requests/:mr_iid/changes
GET /projects/:id/merge_requests/:mr_iid/approvals

# Pipeline Data
GET /projects/:id/pipelines/:pipeline_id
GET /projects/:id/pipelines/:pipeline_id/jobs

# Security Artifacts
GET /projects/:id/vulnerability_findings
GET /projects/:id/pipelines/:id/security_report_summary

# Issues/Planning
GET /projects/:id/issues
GET /projects/:id/milestones
POST /projects/:id/issues (for auto-generated tasks)
```

---

## File Structure

```
devsecops-guardian-suite/
├── .gitlab/
│   └── duo-agents/
│       └── guardian-suite.yml      # Main agent config
├── .compliance/
│   ├── pci-dss.yml                 # PCI-DSS policy
│   ├── gdpr.yml                    # GDPR policy
│   ├── soc2.yml                    # SOC2 policy
│   └── custom.yml                  # Custom policies
├── src/
│   ├── agents/
│   │   ├── compliance/
│   │   ├── security/
│   │   ├── cost/
│   │   ├── performance/
│   │   └── planning/
│   └── utils/
│       ├── evidence-graph.py       # Data aggregator
│       ├── decision-engine.py      # Unified scoring
│       └── actions.py              # MR/Report generation
├── docs/
│   └── modules/
│       ├── compliance.md
│       ├── security.md
│       ├── cost.md
│       ├── performance.md
│       └── planning.md
├── tests/
├── CHANGELOG.md
├── CONTEXT.md                      # This file
├── PROJECT_OVERVIEW.md
└── README.md
```

---

## Common Tasks

### Adding a New Compliance Policy
1. Create `.compliance/my-policy.yml`
2. Define checks using policy schema
3. Reference in `guardian-suite.yml`

### Testing a Module Locally
```bash
cd src/agents/<module>
python -m pytest tests/
```

### Generating Evidence Graph for Testing
```bash
python src/utils/evidence-graph.py --mr-id 123 --output test-data.json
```

---

## Scoring System

### Unified Score (0-100)
```
Final Score = weighted_average([
  compliance_score * 0.25,
  security_score * 0.30,
  cost_score * 0.15,
  performance_score * 0.20,
  planning_score * 0.10
])
```

### Thresholds
- **90-100**: Green (Auto-merge eligible)
- **70-89**: Yellow (Review required)
- **0-69**: Red (Blocked)

---

## Environment Variables

```bash
GUARDIAN_GITLAB_TOKEN      # GitLab API token
GUARDIAN_PROJECT_ID        # Target project ID
GUARDIAN_LOG_LEVEL         # debug/info/warn/error
GUARDIAN_MODULES           # Comma-separated module list
GUARDIAN_AUTO_FIX          # true/false
GUARDIAN_REPORT_FORMAT     # pdf/json/markdown
```

---

## Integration Points

### GitLab CI/CD
```yaml
# .gitlab-ci.yml addition
include:
  - template: Security/SAST.gitlab-ci.yml
  - template: Security/DAST.gitlab-ci.yml
  - template: Security/Dependency-Scanning.gitlab-ci.yml

guardian-analysis:
  stage: .post
  trigger:
    include: .gitlab/duo-agents/guardian-suite.yml
```

### Slack/Teams Notifications
```yaml
notifications:
  slack:
    webhook: $SLACK_WEBHOOK
    channels: ["#devsecops", "#security-alerts"]
  teams:
    webhook: $TEAMS_WEBHOOK
```

---

## Glossary

| Term | Definition |
|------|------------|
| **Evidence Graph** | Unified JSON containing all MR/pipeline context |
| **Guardian Score** | 0-100 composite score from all modules |
| **SOD** | Separation of Duties (compliance requirement) |
| **FP** | False Positive (security context) |
| **SBOM** | Software Bill of Materials |
| **Policy-as-Code** | YAML-defined compliance rules |

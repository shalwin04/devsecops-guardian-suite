# DevSecOps Guardian Suite

[![GitLab AI Hackathon 2026](https://img.shields.io/badge/GitLab-AI%20Hackathon%202026-orange)](https://gitlab.devpost.com/)
[![Duo Agent Platform](https://img.shields.io/badge/Powered%20by-GitLab%20Duo-purple)](https://docs.gitlab.com/ee/user/duo/)

> **One YAML file. Five AI agents. Zero tool fragmentation.**

Transform fragmented DevSecOps workflows into a unified, self-healing operating system with the DevSecOps Guardian Suite—built for GitLab's Duo Agent Platform.

---

## The Problem

| Pain Point | Current Reality | Annual Cost |
|------------|-----------------|-------------|
| Tool fragmentation | 6-14 disconnected tools | $2.6M/team |
| Compliance audits | Manual, quarterly panic | $100K/team |
| Security vulnerabilities | 49% ignored by devs | $500K+ risk |
| Pipeline waste | 40% of pipelines > 5min | $100K/team |
| Performance regressions | Caught in production | 60% of incidents |
| Vague requirements | 30% rework | $300K/team |

**Total: $3M+ per team per year in waste and risk.**

---

## The Solution

```yaml
# .gitlab/duo-agents/guardian-suite.yml
name: DevSecOps Guardian Suite
triggers: [merge_request:opened, pipeline:succeeded]
modules: [compliance, security, cost, performance, planning]
```

**250 lines of YAML → 5 parallel AI agents → 7+ tools eliminated.**

---

## How It Works

```
GitLab Events → Data Aggregator → [5 Parallel Modules] → Unified Decision → Actions
    (MR/Pipeline)    (Evidence Graph)                      (Block/Fix/Report)
```

### The Five Modules

| Module | Purpose | Key Output |
|--------|---------|------------|
| **Compliance** | Automate $100K audits | PDF reports, SOD detection, MR gating |
| **Security** | Smart vuln triage | Auto-dismiss FPs, generate fixes |
| **Cost** | Eliminate runner waste | Pipeline optimization, savings tracking |
| **Performance** | Catch regressions | Benchmarks, N+1 detection, auto-fixes |
| **Planning** | AI product manager | Epic breakdown, scope guard, smart assign |

---

## Quick Start

### Development Setup

```bash
# 1. Clone the repository
git clone https://gitlab.com/ai-hackathon/devsecops-guardian-suite
cd devsecops-guardian-suite

# 2. Install dependencies (monorepo)
npm install

# 3. Configure environment
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
# Edit .env files with your API keys

# 4. Run both backend and frontend
npm run dev

# Or run separately:
npm run dev:backend   # http://localhost:3000
npm run dev:frontend  # http://localhost:5173
```

### GitLab Integration

```bash
# Deploy the GitLab agent configuration
git add .gitlab/duo-agents/guardian-suite.yml
git commit -m "Add DevSecOps Guardian Suite"
git push
```

**That's it.** Guardian Suite activates on your next MR.

---

## Live Demo (90 seconds)

```
t=0s:    git push origin feat/login-encryption
t=15s:   Guardian Suite triggers on MR
t=45s:   5 modules analyze in parallel
         Compliance: 82% ✗ | Security: 1 HIGH ✗
         Cost: +$0.32 ✓ | Perf: +153% ✗ | Planning: ⚠️
t=60s:   Decision: 68/100 → BLOCKED
t=75s:   Auto-fix MR created
t=90s:   @guardian fix-all → Merged ✅
```

---

## Chat Interface

```bash
@guardian status      # "92% PCI, 2 vulns, $47K saved, perf OK"
@guardian fix-all     # Creates unified fix MR
@guardian prioritize  # Sprint prioritization
@guardian optimize    # Pipeline improvements
@guardian report pci  # Generate PDF report
```

---

## CxO Dashboard

```
┌─────────────────────────────────────────────────────────────┐
│ Guardian Suite: Week 12     Compliance: 92% PCI ✓            │
│ ├─ MRs Analyzed: 35/35 (100%)  Security: 3 vulns blocked ✓   │
│ ├─ Cost Saved: $47K YTD ✓         Perf: 99th % stable ✓     │
│ └─ Velocity: 28pts/sprint (+27%)  Planning: 95% ACs ✓       │
└─────────────────────────────────────────────────────────────┘
```

---

## Project Structure

```
devsecops-guardian-suite/
├── backend/                    # TypeScript + LangChain/LangGraph
│   ├── src/
│   │   ├── agents/             # 5 Guardian agents
│   │   │   ├── compliance/
│   │   │   ├── security/
│   │   │   ├── cost/
│   │   │   ├── performance/
│   │   │   └── planning/
│   │   ├── core/
│   │   │   └── orchestrator.ts # LangGraph multi-agent orchestration
│   │   ├── api/                # Hono API routes
│   │   ├── types/              # Shared TypeScript types
│   │   └── utils/              # Logger, config
│   └── package.json
├── frontend/                   # Vite + React + TypeScript
│   ├── src/
│   │   ├── components/         # React components
│   │   ├── pages/              # Dashboard, etc.
│   │   ├── services/           # API client
│   │   └── types/              # Frontend types
│   └── package.json
├── .gitlab/duo-agents/
│   └── guardian-suite.yml      # GitLab agent configuration
├── .compliance/                # Policy-as-code
│   ├── pci-dss.yml
│   ├── gdpr.yml
│   └── custom.yml
├── docs/
│   ├── modules/                # Module documentation
│   └── IDEATION.md             # Feature ideas
├── package.json                # Monorepo root
├── CHANGELOG.md
├── CONTEXT.md
└── README.md
```

---

## Documentation

- **[Project Overview](PROJECT_OVERVIEW.md)** - Full project details
- **[Context Reference](CONTEXT.md)** - Quick lookup for contributors
- **[Changelog](CHANGELOG.md)** - Version history and roadmap

### Module Deep Dives
- **[Compliance Guardian](docs/modules/compliance.md)** - Policy-as-code, SOD detection, PDF reports
- **[Security Guardian](docs/modules/security.md)** - Reachability analysis, auto-fix, SBOM
- **[Cost Guardian](docs/modules/cost.md)** - Pipeline optimization, runner scaling
- **[Performance Guardian](docs/modules/performance.md)** - Benchmarks, N+1 detection, index suggestions
- **[Planning Guardian](docs/modules/planning.md)** - Epic breakdown, scope guard, capacity planning

---

## Why This Wins

| Criteria | How We Excel |
|----------|--------------|
| **Problem Fit** | Solves GitLab's top 6 pain points |
| **Demo Impact** | Live MR → analysis → fix in 5 minutes |
| **Technical** | Multi-agent + Knowledge Graph mastery |
| **Business** | $3M/team savings, $150B market |
| **Timing** | EU AI Act Q2 2026 enforcement |

---

## Technical Requirements

- **Runtime**: 30s per MR
- **Memory**: 4GB
- **GitLab**: Free tier → Ultimate (all work)
- **Dependencies**: GitLab Duo Agent Platform

---

## Roadmap

- [x] **Week 1**: Project structure, documentation
- [ ] **Week 2**: Compliance + Security MVP
- [ ] **Week 3**: Cost + Performance modules
- [ ] **Week 4**: Planning + CxO dashboard
- [ ] **Hackathon**: Demo, polish, submit

---

## Team Collaboration (4 Members)

### Suggested Ownership

| Area | Owner | Key Files |
|------|-------|-----------|
| **Compliance + Security Agents** | Member 1 | `backend/src/agents/compliance/`, `backend/src/agents/security/` |
| **Cost + Performance Agents** | Member 2 | `backend/src/agents/cost/`, `backend/src/agents/performance/` |
| **Planning Agent + Orchestrator** | Member 3 | `backend/src/agents/planning/`, `backend/src/core/` |
| **Frontend Dashboard** | Member 4 | `frontend/src/` |

### Getting Started for Contributors

1. Clone the repo and run `npm install`
2. Create your branch: `git checkout -b feature/your-module`
3. Work on your assigned area
4. Update CHANGELOG.md with your changes
5. Create MR when ready

### Shared Code (Coordinate Changes)
- `backend/src/types/` - Type definitions
- `backend/src/api/` - API routes
- `.compliance/` - Policy files

## Contributing

See [CHANGELOG.md](CHANGELOG.md) for contribution guidelines.

---

## License

MIT License - See [LICENSE](LICENSE) for details.

---

<p align="center">
  <strong>Built for the GitLab AI Hackathon 2026</strong><br>
  <em>This isn't a hackathon project. This is GitLab's next $1B product category.</em>
</p>

# Guardian Suite Backend

TypeScript backend using LangChain/LangGraph for multi-agent orchestration.

## Tech Stack

- **Runtime**: Node.js 20+
- **Language**: TypeScript
- **Framework**: Hono (lightweight, fast)
- **AI/ML**: LangChain, LangGraph
- **LLM**: Anthropic Claude / OpenAI GPT

## Quick Start

```bash
# Install dependencies
npm install

# Copy environment variables
cp .env.example .env
# Edit .env with your API keys

# Run in development mode
npm run dev

# Build for production
npm run build
npm start
```

## Project Structure

```
backend/
├── src/
│   ├── agents/              # Individual guardian agents
│   │   ├── base.ts          # Base agent class
│   │   ├── compliance/      # Compliance Guardian
│   │   ├── security/        # Security Guardian
│   │   ├── cost/            # Cost Guardian
│   │   ├── performance/     # Performance Guardian
│   │   └── planning/        # Planning Guardian
│   ├── core/
│   │   └── orchestrator.ts  # LangGraph orchestration
│   ├── api/
│   │   ├── index.ts         # API setup
│   │   └── routes/          # API routes
│   ├── services/            # External service integrations
│   ├── utils/               # Utilities (logger, config)
│   ├── types/               # TypeScript type definitions
│   └── index.ts             # Entry point
├── tests/                   # Test files
├── package.json
├── tsconfig.json
└── .env.example
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Health check |
| GET | `/` | API info |
| POST | `/api/analyze` | Trigger analysis |
| GET | `/api/analyze/:jobId` | Get analysis result |
| POST | `/api/webhook/gitlab` | GitLab webhook handler |

## Development

```bash
# Run tests
npm test

# Type check
npm run typecheck

# Lint
npm run lint
npm run lint:fix
```

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `NODE_ENV` | No | Environment (development/production) |
| `PORT` | No | Server port (default: 3000) |
| `GITLAB_URL` | No | GitLab instance URL |
| `GITLAB_TOKEN` | Yes* | GitLab API token |
| `LLM_PROVIDER` | No | anthropic or openai |
| `ANTHROPIC_API_KEY` | Yes* | Anthropic API key |
| `OPENAI_API_KEY` | Yes* | OpenAI API key (if using OpenAI) |

*Required for full functionality

## Team Responsibilities

### Agent Owners

| Agent | Owner | Files |
|-------|-------|-------|
| Compliance | TBD | `src/agents/compliance/` |
| Security | TBD | `src/agents/security/` |
| Cost | TBD | `src/agents/cost/` |
| Performance | TBD | `src/agents/performance/` |
| Planning | TBD | `src/agents/planning/` |

### Shared Code
- `src/core/` - Core orchestration (coordinate changes)
- `src/types/` - Type definitions (coordinate changes)
- `src/api/` - API routes

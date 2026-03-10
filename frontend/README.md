# Guardian Suite Frontend

React + TypeScript dashboard for DevSecOps Guardian Suite.

## Tech Stack

- **Framework**: React 18
- **Build Tool**: Vite
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **State Management**: TanStack Query
- **HTTP Client**: Axios
- **Icons**: Lucide React

## Quick Start

```bash
# Install dependencies
npm install

# Copy environment variables
cp .env.example .env.local

# Run development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## Project Structure

```
frontend/
├── src/
│   ├── components/
│   │   ├── common/          # Shared components
│   │   │   └── ScoreBadge.tsx
│   │   ├── dashboard/       # Dashboard components
│   │   │   ├── StatsCard.tsx
│   │   │   └── ModuleCard.tsx
│   │   └── modules/         # Module-specific components
│   ├── pages/
│   │   └── Dashboard.tsx    # Main dashboard page
│   ├── hooks/               # Custom React hooks
│   ├── services/
│   │   └── api.ts           # API service
│   ├── types/
│   │   └── index.ts         # TypeScript types
│   ├── utils/               # Utility functions
│   ├── App.tsx              # Root component
│   ├── main.tsx             # Entry point
│   └── index.css            # Global styles
├── public/
├── index.html
├── package.json
├── tailwind.config.js
├── postcss.config.js
├── tsconfig.json
└── vite.config.ts
```

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run preview` | Preview production build |
| `npm run lint` | Run ESLint |

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `VITE_API_URL` | No | Backend API URL (default: http://localhost:3000) |

## Team Responsibilities

### Component Owners

| Component | Owner | Files |
|-----------|-------|-------|
| Dashboard | TBD | `src/pages/Dashboard.tsx`, `src/components/dashboard/` |
| Module Views | TBD | `src/components/modules/` |
| Common Components | TBD | `src/components/common/` |
| API Integration | TBD | `src/services/` |

## Design System

### Colors
- **Guardian Blue**: `#0284c7` (primary actions)
- **Success Green**: `#16a34a`
- **Warning Yellow**: `#ca8a04`
- **Error Red**: `#dc2626`

### Score Badges
- **Green** (90-100): Passed
- **Yellow** (70-89): Warning
- **Red** (0-69): Blocked

## Adding New Features

1. Create component in appropriate directory
2. Add types to `src/types/index.ts`
3. Update API service if needed
4. Add to relevant page

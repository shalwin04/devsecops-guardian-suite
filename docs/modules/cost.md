# Cost Guardian Module

> Eliminates $100K+/year in runner waste through intelligent pipeline optimization.

---

## Why It Matters

- **$100K+/year** wasted on inefficient CI/CD pipelines
- **40%** of pipelines take longer than 5 minutes
- Idle runners cost money even when not in use
- Developers waste **7+ hours/week** waiting on pipelines

---

## Features

| Feature | What It Does | Business Impact |
|---------|--------------|-----------------|
| **Pipeline Audit** | Flags >5min jobs, parallelization opportunities | 3x speedup |
| **Bash→Docker** | Converts slow scripts → container jobs | 60% time cut |
| **Runner Scaling** | Auto-scales based on queue length | Zero idle waste |
| **Cache Optimization** | Identifies cache misses and opportunities | 40% faster builds |
| **Artifact Management** | Reduces storage costs | 50% storage savings |
| **CxO Dashboard** | "$47K saved YTD" | Exec visibility |

---

## Pipeline Analysis

### Job Duration Analysis

```python
def analyze_job_duration(job):
    """
    Analyze a CI/CD job for optimization opportunities.
    """
    opportunities = []

    # Long-running job detection
    if job.duration > timedelta(minutes=5):
        opportunities.append({
            "type": "LONG_RUNNING",
            "severity": "high",
            "current": job.duration,
            "suggestion": "Consider parallelization or caching"
        })

    # Bash script detection
    if is_bash_heavy(job.script):
        opportunities.append({
            "type": "BASH_TO_DOCKER",
            "severity": "medium",
            "suggestion": "Convert to Docker-based job",
            "estimated_savings": calculate_docker_savings(job)
        })

    # Sequential step detection
    if has_sequential_independent_steps(job):
        opportunities.append({
            "type": "PARALLELIZATION",
            "severity": "high",
            "suggestion": "Split into parallel jobs"
        })

    return opportunities
```

### Optimization Categories

| Category | Detection | Savings Potential |
|----------|-----------|-------------------|
| Long-running jobs | Duration > 5min | 60-80% time |
| Bash scripts | Heavy shell usage | 40-60% time |
| Missing parallelization | Independent steps | 50-70% time |
| Cache misses | No cache hits | 30-50% time |
| Large artifacts | Artifact > 100MB | 20-40% storage |
| Redundant jobs | Duplicate work | 30-50% time |

---

## Auto-Optimization Examples

### 1. Parallel Test Splitting

**Before:**
```yaml
test:
  script:
    - npm test  # 15 minutes, sequential
```

**After (Auto-Generated):**
```yaml
test:
  parallel: 4
  script:
    - npm test -- --shard=$CI_NODE_INDEX/$CI_NODE_TOTAL
  # 4 minutes total (15min / 4 = 3.75min)
```

### 2. Docker-based Build

**Before:**
```yaml
build:
  script:
    - apt-get update
    - apt-get install -y nodejs npm
    - npm install
    - npm run build
  # 8 minutes
```

**After (Auto-Generated):**
```yaml
build:
  image: node:18-alpine
  script:
    - npm ci --cache .npm
    - npm run build
  cache:
    paths:
      - .npm/
  # 2 minutes
```

### 3. Cache Optimization

**Before:**
```yaml
install:
  script:
    - pip install -r requirements.txt
  # 3 minutes every run
```

**After (Auto-Generated):**
```yaml
install:
  script:
    - pip install -r requirements.txt
  cache:
    key: $CI_COMMIT_REF_SLUG
    paths:
      - .pip-cache/
  variables:
    PIP_CACHE_DIR: "$CI_PROJECT_DIR/.pip-cache"
  # 30 seconds (cache hit)
```

---

## Runner Scaling

### Auto-Scaling Logic

```python
def calculate_optimal_runners(metrics):
    """
    Calculate optimal runner count based on queue metrics.
    """
    queue_depth = metrics.pending_jobs
    avg_job_duration = metrics.avg_duration
    current_runners = metrics.active_runners

    # Target: Jobs wait < 2 minutes
    target_wait_time = timedelta(minutes=2)

    # Calculate needed capacity
    jobs_per_hour = queue_depth / avg_job_duration.total_seconds() * 3600
    needed_runners = math.ceil(jobs_per_hour / 60 * target_wait_time.seconds)

    # Apply bounds
    min_runners = 1
    max_runners = metrics.max_runners_allowed

    optimal = max(min_runners, min(max_runners, needed_runners))

    return ScalingRecommendation(
        current=current_runners,
        optimal=optimal,
        action="scale_up" if optimal > current_runners else "scale_down",
        estimated_savings=calculate_cost_difference(current_runners, optimal)
    )
```

### Scaling Schedule

```yaml
runner_scaling:
  schedule:
    - cron: "0 9 * * 1-5"   # 9 AM weekdays
      runners: 10            # Peak development
    - cron: "0 18 * * 1-5"  # 6 PM weekdays
      runners: 3             # After hours
    - cron: "0 0 * * 0,6"   # Weekends
      runners: 1             # Minimal
```

---

## Cost Tracking

### Per-Pipeline Cost Calculation

```python
def calculate_pipeline_cost(pipeline):
    """
    Calculate the cost of a pipeline run.
    """
    total_cost = 0

    for job in pipeline.jobs:
        # Compute cost (per minute)
        compute_minutes = job.duration.total_seconds() / 60
        runner_cost_per_minute = get_runner_cost(job.runner_type)
        compute_cost = compute_minutes * runner_cost_per_minute

        # Storage cost
        artifact_size_gb = job.artifact_size / (1024 ** 3)
        storage_cost = artifact_size_gb * STORAGE_COST_PER_GB

        total_cost += compute_cost + storage_cost

    return PipelineCost(
        compute=sum(j.compute_cost for j in pipeline.jobs),
        storage=sum(j.storage_cost for j in pipeline.jobs),
        total=total_cost,
        vs_baseline=compare_to_baseline(total_cost, pipeline.project)
    )
```

### Cost Dashboard Metrics

```
┌─────────────────────────────────────────────────────────┐
│ Cost Guardian Dashboard - March 2026                    │
├─────────────────────────────────────────────────────────┤
│ Total Pipeline Runs:     1,234                          │
│ Total Compute Cost:      $2,456                         │
│ Total Storage Cost:      $234                           │
│ Cost per Pipeline:       $2.18 (↓23% vs baseline)       │
│                                                         │
│ Optimizations Applied:                                  │
│ ├─ Parallel splitting:   45 jobs (saved $890)          │
│ ├─ Cache optimization:   67 jobs (saved $456)          │
│ ├─ Docker conversion:    23 jobs (saved $234)          │
│ └─ Runner right-sizing:  (saved $1,200)                │
│                                                         │
│ Total Savings This Month: $2,780                        │
│ Projected Annual Savings: $33,360                       │
└─────────────────────────────────────────────────────────┘
```

---

## Integration with Evidence Graph

```json
{
  "cost": {
    "pipeline_cost": {
      "compute": 0.45,
      "storage": 0.02,
      "total": 0.47
    },
    "optimizations_available": [
      {
        "job": "e2e-tests",
        "type": "parallelization",
        "current_duration": "7m42s",
        "estimated_duration": "2m15s",
        "savings": "$0.12"
      }
    ],
    "runner_recommendation": {
      "current": 5,
      "optimal": 3,
      "monthly_savings": "$450"
    },
    "overall_score": 72
  }
}
```

---

## Configuration

```yaml
# In guardian-suite.yml
modules:
  cost:
    enabled: true
    settings:
      job_duration_threshold: 5m
      auto_optimize: true
      optimization_types:
        - parallelization
        - caching
        - docker_conversion
        - artifact_cleanup
      runner_scaling:
        enabled: true
        min_runners: 1
        max_runners: 20
      cost_tracking:
        enabled: true
        currency: USD
        alert_threshold: 100  # per day
      report_schedule: weekly
```

---

## Sample Outputs

### Optimization Suggestion Comment
```markdown
## 💰 Cost Guardian: Optimization Available

**Job**: `e2e-tests`

### Current State
- Duration: **7m 42s**
- Cost: **$0.32/run**
- Runs/day: ~15
- Monthly cost: **$144**

### Suggested Optimization
**Split into 4 parallel shards**

```yaml
e2e-tests:
  parallel: 4
  script:
    - npx playwright test --shard=$CI_NODE_INDEX/$CI_NODE_TOTAL
```

### Expected Results
- Duration: **2m 15s** (68% faster)
- Cost: **$0.18/run** (44% cheaper)
- Monthly savings: **$63**

**[Apply Optimization](./mr/cost-optimize-123)** | [Dismiss](./dismiss)
```

### Monthly Report
```markdown
## 💰 Cost Guardian Monthly Report - March 2026

### Summary
| Metric | Value | vs Last Month |
|--------|-------|---------------|
| Total Pipelines | 1,234 | +12% |
| Total Cost | $2,690 | -18% |
| Cost per Pipeline | $2.18 | -26% |
| Optimizations Applied | 135 | +45% |

### Top Optimizations
1. **Parallel Test Splitting** - 45 jobs - Saved $890
2. **Cache Implementation** - 67 jobs - Saved $456
3. **Docker Conversion** - 23 jobs - Saved $234

### Recommendations
- Consider upgrading to larger runners for build jobs (ROI: 3x)
- Archive artifacts older than 30 days (potential savings: $120/mo)
```

---

## Metrics & KPIs

| Metric | Description | Target |
|--------|-------------|--------|
| Pipeline Duration | Average pipeline time | < 10 min |
| Cost per Pipeline | Average cost per run | < $1 |
| Cache Hit Rate | % of cache hits | > 80% |
| Runner Utilization | % of runner active time | > 70% |
| Optimization Adoption | % of suggestions applied | > 60% |

---

## Roadmap

- [ ] **v0.2**: Spot instance integration for cost savings
- [ ] **v0.3**: ML-based job duration prediction
- [ ] **v0.4**: Cross-project resource sharing
- [ ] **v0.5**: Carbon footprint tracking

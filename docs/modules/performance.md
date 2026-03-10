# Performance Guardian Module

> Catches production regressions at MR time through automated benchmarking and trend analysis.

---

## Why It Matters

- **60%** of production incidents are performance regressions missed in MRs
- N+1 queries cost **$10K+/incident** in debugging and remediation
- Memory leaks often go undetected until production
- Frontend performance directly impacts conversion rates

---

## Features

| Feature | What It Does | Business Impact |
|---------|--------------|-----------------|
| **MR Benchmarks** | Compares MR vs main branch performance | Catches N+1, memory leaks |
| **Golden Signals** | Latency, errors, saturation tracking | Production readiness |
| **Auto-Fix MRs** | "Add indexes to users table" | Self-healing performance |
| **Frontend Vitals** | Core Web Vitals from CI artifacts | Real user impact |
| **Trend Analysis** | Historical performance tracking | Proactive degradation alerts |
| **Load Testing** | Automated load test integration | Capacity planning |

---

## Benchmark Types

### Backend Benchmarks

| Benchmark | What It Measures | Threshold |
|-----------|------------------|-----------|
| API Latency | Response time (p50, p95, p99) | p95 < 200ms |
| Database Queries | Query count per request | < 10 queries |
| Memory Usage | Peak memory consumption | < 512MB |
| CPU Usage | CPU time per request | < 100ms |
| Throughput | Requests per second | > 1000 RPS |

### Frontend Benchmarks

| Benchmark | What It Measures | Threshold |
|-----------|------------------|-----------|
| LCP | Largest Contentful Paint | < 2.5s |
| FID | First Input Delay | < 100ms |
| CLS | Cumulative Layout Shift | < 0.1 |
| TTI | Time to Interactive | < 3.8s |
| Bundle Size | JavaScript bundle size | < 250KB |

### Database Benchmarks

| Benchmark | What It Measures | Threshold |
|-----------|------------------|-----------|
| Query Time | Execution time | < 50ms |
| Index Usage | % of queries using indexes | > 95% |
| Lock Wait | Time waiting for locks | < 10ms |
| Connection Pool | Pool utilization | < 80% |

---

## N+1 Query Detection

### Detection Logic

```python
def detect_n_plus_one(request_trace):
    """
    Detect N+1 query patterns in request traces.
    """
    query_patterns = {}

    for query in request_trace.queries:
        # Normalize query (remove specific IDs)
        pattern = normalize_query(query.sql)

        if pattern not in query_patterns:
            query_patterns[pattern] = []
        query_patterns[pattern].append(query)

    n_plus_one_issues = []

    for pattern, queries in query_patterns.items():
        if len(queries) > 5:  # Same query executed 5+ times
            n_plus_one_issues.append({
                "pattern": pattern,
                "count": len(queries),
                "total_time": sum(q.duration for q in queries),
                "location": find_code_location(queries[0]),
                "fix_suggestion": generate_fix(pattern)
            })

    return n_plus_one_issues
```

### Auto-Fix for N+1

**Before (Detected):**
```python
def get_users_with_posts():
    users = User.objects.all()
    for user in users:
        posts = user.posts.all()  # N+1 query!
        yield {"user": user, "posts": posts}
```

**After (Auto-Generated Fix):**
```python
def get_users_with_posts():
    users = User.objects.prefetch_related('posts').all()
    for user in users:
        posts = user.posts.all()  # Uses prefetched data
        yield {"user": user, "posts": posts}
```

---

## Benchmark Comparison

### MR vs Main Branch

```python
def compare_benchmarks(mr_results, main_results):
    """
    Compare performance between MR and main branch.
    """
    comparisons = []

    for metric in BENCHMARK_METRICS:
        mr_value = mr_results.get(metric)
        main_value = main_results.get(metric)

        if mr_value and main_value:
            change = (mr_value - main_value) / main_value * 100
            regression = change > REGRESSION_THRESHOLDS[metric]

            comparisons.append({
                "metric": metric,
                "main": main_value,
                "mr": mr_value,
                "change_percent": change,
                "is_regression": regression,
                "severity": calculate_severity(metric, change)
            })

    return BenchmarkComparison(
        comparisons=comparisons,
        overall_regression=any(c["is_regression"] for c in comparisons),
        score=calculate_performance_score(comparisons)
    )
```

### Regression Thresholds

| Metric | Warning | Critical |
|--------|---------|----------|
| API Latency (p95) | +10% | +25% |
| Database Queries | +2 queries | +5 queries |
| Memory Usage | +10% | +25% |
| Bundle Size | +5% | +15% |
| LCP | +500ms | +1000ms |

---

## Memory Leak Detection

```python
def detect_memory_leaks(benchmark_runs):
    """
    Detect memory leaks through trend analysis.
    """
    memory_trend = []

    for run in benchmark_runs:
        memory_trend.append({
            "timestamp": run.timestamp,
            "heap_used": run.metrics.heap_used,
            "heap_total": run.metrics.heap_total
        })

    # Check for consistent memory growth
    if len(memory_trend) >= 5:
        growth_rate = calculate_growth_rate(memory_trend)

        if growth_rate > 0.05:  # 5% growth per run
            return MemoryLeakWarning(
                growth_rate=growth_rate,
                projected_oom=estimate_oom_time(memory_trend),
                suggestion="Review object lifecycle and cleanup"
            )

    return None
```

---

## Index Suggestions

### Missing Index Detection

```python
def suggest_indexes(slow_queries):
    """
    Analyze slow queries and suggest indexes.
    """
    suggestions = []

    for query in slow_queries:
        plan = explain_query(query)

        if plan.seq_scan and plan.rows > 1000:
            # Sequential scan on large table
            columns = extract_where_columns(query.sql)

            suggestions.append({
                "table": plan.table,
                "columns": columns,
                "current_time": query.duration,
                "estimated_improvement": estimate_with_index(plan),
                "sql": generate_index_sql(plan.table, columns)
            })

    return suggestions
```

### Auto-Generated Migration

```sql
-- Auto-generated by Performance Guardian
-- Expected improvement: 95% faster queries on users table

CREATE INDEX CONCURRENTLY idx_users_email_created
ON users (email, created_at)
WHERE deleted_at IS NULL;

-- Affected queries: 15
-- Current avg time: 450ms
-- Estimated new time: 12ms
```

---

## Integration with Evidence Graph

```json
{
  "performance": {
    "benchmarks": {
      "api_latency_p95": {
        "main": 150,
        "mr": 180,
        "change": "+20%",
        "status": "warning"
      },
      "database_queries": {
        "main": 8,
        "mr": 15,
        "change": "+87%",
        "status": "regression"
      }
    },
    "n_plus_one": [
      {
        "query": "SELECT * FROM posts WHERE user_id = ?",
        "count": 25,
        "fix_available": true
      }
    ],
    "memory_leak": false,
    "index_suggestions": [
      {
        "table": "users",
        "columns": ["email", "created_at"],
        "improvement": "95%"
      }
    ],
    "overall_score": 65
  }
}
```

---

## Configuration

```yaml
# In guardian-suite.yml
modules:
  performance:
    enabled: true
    settings:
      benchmarks:
        enabled: true
        compare_to: main
        metrics:
          - api_latency
          - database_queries
          - memory_usage
          - bundle_size
      n_plus_one_detection:
        enabled: true
        threshold: 5
        auto_fix: true
      memory_leak_detection:
        enabled: true
        sample_count: 10
      index_suggestions:
        enabled: true
        auto_create_migration: true
      frontend_vitals:
        enabled: true
        lighthouse: true
      thresholds:
        api_latency_p95_warning: 10  # percent
        api_latency_p95_critical: 25
        query_count_warning: 2
        query_count_critical: 5
```

---

## Sample Outputs

### Regression Alert
```markdown
## ⚡ Performance Guardian: Regression Detected

**MR vs main branch comparison**

| Metric | main | This MR | Change | Status |
|--------|------|---------|--------|--------|
| API Latency (p95) | 150ms | 180ms | +20% | ⚠️ Warning |
| Database Queries | 8 | 15 | +87% | 🔴 Regression |
| Memory Usage | 256MB | 262MB | +2% | ✅ OK |
| Bundle Size | 220KB | 218KB | -1% | ✅ OK |

### N+1 Query Detected

```sql
SELECT * FROM posts WHERE user_id = ?
-- Executed 25 times (should be 1 with eager loading)
```

**Location**: `app/controllers/users_controller.rb:45`

### Auto-Fix Available
**[MR #789 - Fix N+1 in users controller](./mr/789)**

Changes:
- Add `.includes(:posts)` to User query
- Expected: 15 queries → 2 queries

---

**This MR is BLOCKED** until performance regression is resolved.
```

### Index Suggestion
```markdown
## ⚡ Performance Guardian: Index Suggestion

**Slow query detected** (executed 45 times today)

```sql
SELECT * FROM users WHERE email = ? AND created_at > ?
```

- Current execution time: **450ms** (p95)
- Sequential scan on 2.5M rows

### Suggested Index
```sql
CREATE INDEX CONCURRENTLY idx_users_email_created
ON users (email, created_at)
WHERE deleted_at IS NULL;
```

- Estimated new execution time: **12ms** (97% improvement)

**[Create Migration MR](./create-migration)** | [Dismiss](./dismiss)
```

---

## Metrics & KPIs

| Metric | Description | Target |
|--------|-------------|--------|
| Regressions Caught | % caught before prod | > 95% |
| False Positive Rate | % of false regression alerts | < 10% |
| Mean Time to Fix | Hours to resolve perf issue | < 8 hours |
| P95 Latency | 95th percentile response time | < 200ms |
| N+1 Detection Rate | % of N+1 issues caught | > 90% |

---

## Roadmap

- [ ] **v0.2**: APM integration (Datadog, New Relic)
- [ ] **v0.3**: Automated load testing in CI
- [ ] **v0.4**: ML-based anomaly detection
- [ ] **v0.5**: Real User Monitoring (RUM) integration

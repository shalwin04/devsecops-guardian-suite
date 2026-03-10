# Planning Guardian Module

> AI product manager that prevents 30% rework through intelligent epic breakdown and scope validation.

---

## Why It Matters

- **30%** of development work is rework due to unclear requirements
- Vague tickets lead to misaligned implementations
- No sprint capacity planning = constant overcommitment
- Story point estimation is inconsistent across teams

---

## Features

| Feature | What It Does | Business Impact |
|---------|--------------|-----------------|
| **Epic Breakdown** | User story → 5 stories + ACs + points | 50% planning time reduction |
| **Scope Guard** | Flags scope creep vs original epic | On-time delivery |
| **Smart Assign** | Expertise + workload → optimal assignee | Balanced teams |
| **Sprint Gates** | Blocks commits if planning incomplete | Discipline |
| **AC Validation** | Ensures acceptance criteria are complete | Clear done definition |
| **Capacity Planning** | Team velocity + availability → sprint scope | Realistic commitments |

---

## Epic Breakdown

### Input: Vague Epic
```
"As a user, I want a better login experience"
```

### Output: Structured Stories

```yaml
epic: "Better Login Experience"
generated_stories:
  - title: "Implement remember me checkbox"
    description: |
      Add a "Remember me" checkbox to the login form that persists
      the user session for 30 days when checked.
    acceptance_criteria:
      - Checkbox appears below password field
      - Checking it sets session expiry to 30 days
      - Unchecking uses default 24-hour expiry
      - State persists across page reloads
    story_points: 2
    labels: ["frontend", "auth"]

  - title: "Add social login (Google)"
    description: |
      Allow users to authenticate using their Google account
      via OAuth 2.0.
    acceptance_criteria:
      - "Sign in with Google" button on login page
      - Redirects to Google OAuth flow
      - Creates/links account on successful auth
      - Handles OAuth errors gracefully
    story_points: 5
    labels: ["backend", "frontend", "auth", "oauth"]

  - title: "Implement password strength indicator"
    description: |
      Show real-time password strength feedback during registration
      and password change.
    acceptance_criteria:
      - Visual indicator (bar/color) updates as user types
      - Shows requirements (length, special chars, etc.)
      - Blocks weak passwords from submission
      - Accessible for screen readers
    story_points: 3
    labels: ["frontend", "security"]

total_points: 10
estimated_sprint_fit: "Fits in one sprint for team of 5"
```

### Breakdown Logic

```python
def breakdown_epic(epic_description):
    """
    Break down a vague epic into actionable stories.
    """
    # Extract user intent and context
    intent = analyze_intent(epic_description)

    # Identify required capabilities
    capabilities = identify_capabilities(intent)

    # Generate stories for each capability
    stories = []
    for capability in capabilities:
        story = {
            "title": generate_story_title(capability),
            "description": generate_description(capability, intent),
            "acceptance_criteria": generate_acs(capability),
            "story_points": estimate_points(capability),
            "labels": infer_labels(capability)
        }
        stories.append(story)

    # Identify dependencies
    dependencies = identify_dependencies(stories)

    return EpicBreakdown(
        original=epic_description,
        stories=stories,
        dependencies=dependencies,
        total_points=sum(s["story_points"] for s in stories)
    )
```

---

## Scope Guard

### Detection Logic

```python
def detect_scope_creep(mr, original_issue):
    """
    Detect if an MR has scope beyond the original issue.
    """
    # Analyze original issue scope
    original_scope = analyze_scope(original_issue)

    # Analyze MR changes
    mr_scope = analyze_changes(mr.diff)

    # Compare
    scope_additions = mr_scope - original_scope

    if scope_additions:
        return ScopeCreepAlert(
            original_scope=original_scope,
            additions=scope_additions,
            recommendation=generate_recommendation(scope_additions)
        )

    return None
```

### Scope Categories

| Category | Detection | Action |
|----------|-----------|--------|
| **File Creep** | New files not related to issue | Suggest new issue |
| **Feature Creep** | Functionality beyond ACs | Split into new story |
| **Refactor Creep** | Unrelated refactoring | Suggest separate MR |
| **Test Creep** | Tests for unrelated code | Review for relevance |

### Sample Alert

```markdown
## 📋 Planning Guardian: Scope Creep Detected

**Original Issue**: #123 - Add password reset functionality

**Detected Additions** (not in original scope):
- New file: `src/auth/mfa.py` (MFA functionality)
- Modified: `src/ui/theme.py` (unrelated styling)
- New tests for email service (unrelated)

### Recommendation
Split this MR into:
1. **MR #456**: Password reset (original scope)
2. **New Issue**: MFA implementation
3. **New Issue**: Theme updates

**[Split MR](./split)** | **[Justify Scope](./justify)** | **[Dismiss](./dismiss)**
```

---

## Smart Assignment

### Assignment Algorithm

```python
def suggest_assignee(issue, team):
    """
    Suggest optimal assignee based on expertise and workload.
    """
    scores = {}

    for member in team:
        # Expertise score (0-50)
        expertise = calculate_expertise(member, issue.labels)

        # Availability score (0-30)
        availability = calculate_availability(member)

        # Workload balance score (0-20)
        balance = calculate_workload_balance(member, team)

        scores[member] = expertise + availability + balance

    # Return top suggestion with explanation
    best = max(scores, key=scores.get)

    return AssignmentSuggestion(
        assignee=best,
        score=scores[best],
        reasoning=generate_reasoning(best, issue)
    )
```

### Expertise Detection

```yaml
team_expertise:
  alice:
    primary: ["frontend", "react", "typescript"]
    secondary: ["testing", "accessibility"]
    recent_issues: ["#100", "#105", "#110"]

  bob:
    primary: ["backend", "python", "database"]
    secondary: ["devops", "docker"]
    recent_issues: ["#101", "#106", "#111"]

  carol:
    primary: ["security", "auth", "encryption"]
    secondary: ["backend", "compliance"]
    recent_issues: ["#102", "#107"]
```

### Sample Suggestion

```markdown
## 📋 Planning Guardian: Assignment Suggestion

**Issue**: #125 - Implement OAuth 2.0 for Google login

**Suggested Assignee**: Carol

### Why Carol?
- **Expertise Match**: 95%
  - Primary skills: security, auth ✓
  - Recent work: OAuth implementation (#102)
- **Availability**: High (2 issues in sprint vs team avg 4)
- **Context**: Recently worked on related auth module

**Alternative**: Alice (78% match, frontend OAuth components)

**[Assign to Carol](./assign/carol)** | **[Assign to Alice](./assign/alice)** | **[Manual](./manual)**
```

---

## Sprint Gates

### Gate Rules

```yaml
sprint_gates:
  - name: "Acceptance Criteria Required"
    check: issue.acceptance_criteria.count >= 3
    block: true
    message: "Issues must have at least 3 acceptance criteria"

  - name: "Story Points Required"
    check: issue.story_points > 0
    block: true
    message: "Issues must be estimated"

  - name: "Labels Required"
    check: issue.labels.includes_any(["frontend", "backend", "infra"])
    block: false
    message: "Consider adding component labels"

  - name: "Sprint Capacity"
    check: sprint.committed_points <= team.velocity * 0.9
    block: true
    message: "Sprint is at capacity"
```

### Gate Enforcement

```python
def enforce_sprint_gates(issue, sprint):
    """
    Check if issue meets sprint gates before allowing commit.
    """
    violations = []

    for gate in SPRINT_GATES:
        if not evaluate_gate(gate, issue, sprint):
            violations.append({
                "gate": gate.name,
                "blocking": gate.block,
                "message": gate.message
            })

    if any(v["blocking"] for v in violations):
        return GateResult(
            passed=False,
            violations=violations,
            action="block_commit"
        )

    return GateResult(passed=True, violations=violations)
```

---

## Acceptance Criteria Validation

### Validation Rules

| Rule | Check | Example Fix |
|------|-------|-------------|
| **Minimum Count** | >= 3 ACs | Add more specific criteria |
| **Testability** | Each AC must be verifiable | Rewrite vague ACs |
| **Measurability** | Include specific values | "fast" → "< 200ms" |
| **Independence** | ACs shouldn't overlap | Merge duplicate ACs |
| **Completeness** | Cover happy/error paths | Add error handling ACs |

### Sample Validation

```markdown
## 📋 Planning Guardian: AC Validation

**Issue**: #130 - User profile page

### Current Acceptance Criteria
1. ✅ User can view their profile information
2. ⚠️ Page should be fast ← **Not measurable**
3. ❌ And looks good ← **Not testable**

### Suggested Improvements
1. Keep as-is
2. "Page loads in < 2 seconds on 3G connection"
3. Replace with:
   - "Profile displays user avatar, name, and email"
   - "Layout matches Figma design #45"
   - "Responsive on mobile (320px+)"

**[Apply Suggestions](./apply)** | **[Edit Manually](./edit)**
```

---

## Capacity Planning

### Sprint Capacity Calculation

```python
def calculate_sprint_capacity(team, sprint):
    """
    Calculate team capacity for a sprint.
    """
    total_capacity = 0

    for member in team:
        # Base capacity
        base = member.weekly_points * sprint.weeks

        # Adjust for PTO
        pto_days = get_pto_days(member, sprint)
        pto_adjustment = pto_days / sprint.working_days

        # Adjust for meetings/overhead
        overhead = 0.2  # 20% for meetings, etc.

        member_capacity = base * (1 - pto_adjustment) * (1 - overhead)
        total_capacity += member_capacity

    # Apply team velocity factor
    velocity_factor = team.avg_velocity / team.avg_commitment

    return SprintCapacity(
        raw=total_capacity,
        adjusted=total_capacity * velocity_factor,
        team_members=len(team),
        recommended_commitment=total_capacity * velocity_factor * 0.9
    )
```

### Capacity Dashboard

```
┌─────────────────────────────────────────────────────────┐
│ Sprint 15 Capacity Planning                             │
├─────────────────────────────────────────────────────────┤
│ Team Capacity:                                          │
│ ├─ Alice: 8 pts (full availability)                    │
│ ├─ Bob: 6 pts (2 days PTO)                             │
│ └─ Carol: 8 pts (full availability)                    │
│ Total Raw: 22 pts                                       │
│                                                         │
│ Adjustments:                                            │
│ ├─ Velocity Factor: 0.85 (historical)                  │
│ └─ Buffer: 10%                                         │
│                                                         │
│ Recommended Commitment: 17 pts                          │
│ Currently Committed: 15 pts ✅                          │
│ Remaining Capacity: 2 pts                               │
└─────────────────────────────────────────────────────────┘
```

---

## Integration with Evidence Graph

```json
{
  "planning": {
    "issue_quality": {
      "has_acceptance_criteria": true,
      "ac_count": 5,
      "ac_quality_score": 85,
      "has_story_points": true,
      "has_labels": true
    },
    "scope_analysis": {
      "original_scope_files": 5,
      "mr_files": 7,
      "scope_creep_detected": true,
      "creep_files": ["src/unrelated.py"]
    },
    "assignment": {
      "current": "unassigned",
      "suggested": "carol",
      "match_score": 95
    },
    "sprint_gates": {
      "passed": true,
      "violations": []
    },
    "overall_score": 78
  }
}
```

---

## Configuration

```yaml
# In guardian-suite.yml
modules:
  planning:
    enabled: true
    settings:
      epic_breakdown:
        enabled: true
        auto_create_issues: false  # Suggest only
      scope_guard:
        enabled: true
        strict_mode: false  # Warn, don't block
      smart_assign:
        enabled: true
        use_historical_data: true
      sprint_gates:
        enabled: true
        gates:
          - min_acceptance_criteria: 3
          - require_story_points: true
          - require_labels: false
      capacity_planning:
        enabled: true
        buffer_percent: 10
      ac_validation:
        enabled: true
        auto_suggest: true
```

---

## Sample Outputs

### Epic Breakdown
```markdown
## 📋 Planning Guardian: Epic Breakdown

**Epic**: "As a user, I want better login experience"

### Generated Stories (3)

| # | Title | Points | Labels |
|---|-------|--------|--------|
| 1 | Implement remember me checkbox | 2 | frontend, auth |
| 2 | Add social login (Google) | 5 | backend, frontend, oauth |
| 3 | Password strength indicator | 3 | frontend, security |

**Total**: 10 points (~1 sprint for team of 5)

### Dependencies
- Story 2 depends on OAuth library setup (infra task)

**[Create Issues](./create)** | **[Edit Breakdown](./edit)** | **[Dismiss](./dismiss)**
```

---

## Metrics & KPIs

| Metric | Description | Target |
|--------|-------------|--------|
| Rework Rate | % of stories requiring rework | < 10% |
| AC Completeness | % of issues with full ACs | > 95% |
| Sprint Predictability | Delivered vs committed | > 85% |
| Assignment Accuracy | Suggested = actual | > 70% |
| Scope Creep Detection | % of creep caught | > 80% |

---

## Roadmap

- [ ] **v0.2**: Integration with Jira/Linear for hybrid teams
- [ ] **v0.3**: ML-based story point estimation
- [ ] **v0.4**: Automatic dependency detection between stories
- [ ] **v0.5**: Team health metrics and burnout prediction

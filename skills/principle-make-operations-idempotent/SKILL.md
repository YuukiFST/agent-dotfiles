---
name: principle-make-operations-idempotent
description: "Apply when designing jobs, commands, lifecycle steps, or processing loops that run amid crashes, restarts, and retries. Converge to the same end state regardless of partial prior runs."
metadata:
  tested-with: "claude-code claude-haiku-5-5:medium; claude-code claude-sonnet-5-5:medium"
  tested-on: "2026-12-02"
---

# Make operations idempotent

Every state-mutating operation converges to the same end state however many times it runs and wherever the previous run stopped.

- **Derive each step from the state that exists.** Read the current state, compare it to the goal, and apply only the difference, so a repeat finds nothing left to do: a retried write upserts on a natural key instead of inserting again.
- **Leftovers are recognizable as stale.** A lock, temporary file, half-written record or claimed job carries evidence the next run can judge wherever the previous one stopped: a stale lock detected by its PID or lease, a temporary path renamed into place, artifacts compared by content instead of creation order.

**The test:** what happens if it runs twice in a row, if the previous run crashed at each possible point, and if two runs overlap on the same state? An answer that depends on what state was left behind needs a reconciliation step; one that depends on which run wins needs a lock, lease or compare-and-set.

Adapted from [pstack](https://github.com/cursor/plugins/tree/main/pstack/skills/principle-make-operations-idempotent), MIT, see `LICENSE`.

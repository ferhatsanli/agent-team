# Proposal: Fault-Tolerant Task Execution

**Recommended model:** Claude Sonnet 5.5

**Type:** Development proposal, split into small implementation stages  
**Status:** Awaiting Project Manager review and explicit CEO approval  
**Primary goal:** Prevent task loss, duplicate execution, and unsafe retries when a Manager session or machine is interrupted.

## Proposal origin and ownership

The proposals in `ChatGPT Proposals/` were developed collaboratively by the CEO and ChatGPT through discussion. The CEO supplied the goals, context, preferences, and final direction; ChatGPT helped research, structure, challenge, and draft the technical proposals.

These documents therefore represent CEO-sponsored work developed with AI assistance. They are not unilateral instructions from ChatGPT. The CEO retains ownership of priorities and final decisions, and the Project Manager must independently validate every technical claim against the repository, current tooling, and actual environment before acting.

## 1. Problem

A Manager, Developer, or Tester may stop unexpectedly. The computer may restart, a terminal may close, or an agent may finish an action before its result is recorded. On restart, the system must determine what actually happened before continuing.

This proposal concerns reliability of the existing agents. It does not add a new agent role and does not authorize implementation.

## 2. Keep the work in three independently reviewable stages

Do not implement all mechanisms in one change. Complete and verify each stage before proposing the next.

### Stage 1 — Checkpoint: persist task progress

**Goal:** Store the minimum durable information needed to know where each task stopped.

Requirements:
- Inspect the existing task files, status fields, reports, and repository conventions first.
- Reuse the existing source of truth. Do not introduce a database or new service unless the current architecture demonstrably requires one and the CEO approves it.
- Record a checkpoint at meaningful state transitions, not after every token or log line.
- A checkpoint should contain, where available:
  - Stable task ID.
  - Current lifecycle state and stage.
  - Current owner/agent.
  - Last completed step.
  - Next intended step.
  - Relevant branch and commit SHA.
  - Links to Developer/Tester reports.
  - Timestamp and checkpoint schema version.
- Write updates atomically where the existing storage mechanism supports it. A partially written checkpoint must not be treated as valid.
- Do not store secrets, credentials, or unnecessary conversation transcripts in checkpoints.
- Unknown values must remain explicitly unknown; do not guess.

**Acceptance criteria:**
- A task's latest valid checkpoint can be read after the Manager process exits.
- A malformed or incomplete checkpoint is detected and reported.
- Existing task workflow remains unchanged when checkpointing is unavailable.

### Stage 2 — Recovery: resume safely after interruption

**Goal:** On startup or reconnection, inspect persisted state and decide whether a task can safely continue.

Requirements:
- Recovery must be read-only during its initial inspection.
- Compare the checkpoint with the actual task record, branch/commit state, and available agent reports.
- Classify each task as one of:
  - Safe to resume.
  - Already completed; do not rerun.
  - Waiting for CEO input.
  - Blocked; requires investigation.
  - State is ambiguous; stop and ask for human review.
- Resume only from the last confirmed completed boundary.
- Do not assume an action failed merely because its completion report is missing. It may have succeeded before the interruption.
- Before retrying any operation that can create external side effects, verify whether it already happened. If that cannot be verified, stop for human review.
- Never silently discard a task or overwrite a newer checkpoint with older state.

**Acceptance criteria:**
- A completed task is not executed again after restart.
- An interrupted task resumes only when the last safe continuation point is known.
- Ambiguous state causes a clear stop/report, not an automatic retry.
- Recovery produces a concise report of the decision and evidence.

### Stage 3 — Task locking: prevent duplicate concurrent execution

**Goal:** Prevent two Managers from owning and executing the same task simultaneously.

Requirements:
- Inspect whether the current system already has a lock or single-Manager guarantee.
- Use the simplest storage mechanism already available in the repository/runtime.
- A lock must identify the task, owner/session, acquisition time, and enough information to detect stale ownership.
- Lock acquisition must be atomic if the chosen storage supports it.
- A second Manager must not start the same task while a valid lock exists.
- A stale lock must not be removed solely because it is old. Verify that its owner is no longer active, or require human intervention when that cannot be established.
- Release the lock on normal completion and handle process termination safely.
- Locking must not block unrelated task IDs.

**Acceptance criteria:**
- Two concurrent attempts for the same task cannot both acquire ownership.
- Different tasks can proceed independently where the current architecture permits.
- A stale or ambiguous lock fails safely and is reported.
- A completed task cannot be restarted merely because its lock was released.

## 3. Global safety rules

- Preserve the existing Manager, Developer, Tester, and CEO responsibilities.
- Do not add agent roles.
- Do not change task semantics or mark tasks complete based only on a checkpoint.
- A checkpoint is evidence of recorded progress, not proof that an external action succeeded.
- Prefer at-most-once behavior for side-effecting operations; when exactly-once behavior cannot be guaranteed, detect ambiguity and request human review.
- Keep logs concise and avoid copying large transcripts.
- Do not introduce extra LLM calls for checkpointing, recovery decisions, or lock management. Use deterministic code and existing task metadata wherever possible.
- If deterministic recovery is impossible, ask the CEO instead of asking an LLM to guess.
- No runtime changes before explicit CEO approval.

## 4. Required implementation workflow

For each stage separately:

1. Inspect the current repository and identify the exact files and existing mechanisms involved.
2. Propose the smallest change, including data format and failure behavior.
3. List tests and compatibility risks.
4. Wait for explicit CEO approval.
5. Implement only that stage.
6. Run the focused tests and report changed files and results.
7. Do not start the next stage until the previous stage is accepted.

## 5. Initial review requested

The first task is **inspection only**. Do not implement anything yet.

The Project Manager should report:
- Current task lifecycle and status source of truth.
- Where task reports and agent ownership are stored.
- Existing restart/reconnection behavior.
- Whether multiple Managers can currently execute concurrently.
- The smallest safe design for Stage 1 (Checkpoint), including exact proposed files and tests.

Do not design or implement Stages 2 and 3 in detail until Stage 1 has been reviewed. Do not change runtime behavior without explicit CEO approval.

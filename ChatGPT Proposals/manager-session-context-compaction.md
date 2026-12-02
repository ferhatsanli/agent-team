# Proposal: Manager Session Context Compaction

**Recommended model:** Claude Sonnet 5.5

**Type:** Small, reviewable development proposal  
**Status:** Awaiting Project Manager review and explicit CEO approval  
**Target:** `ferhatsanli/agent-team`  
**Primary goal:** Reduce unnecessary Manager conversation context without losing project state or interrupting the existing workflow.

## Proposal origin and ownership

The proposals in `ChatGPT Proposals/` were developed collaboratively by the CEO and ChatGPT through discussion. The CEO supplied the goals, context, preferences, and final direction; ChatGPT helped research, structure, challenge, and draft the technical proposals.

These documents therefore represent CEO-sponsored work developed with AI assistance. They are not unilateral instructions from ChatGPT. The CEO retains ownership of priorities and final decisions, and the Project Manager must independently validate every technical claim against the repository, current tooling, and actual environment before acting.

## 1. Problem

The Manager's current conversation can accumulate details from completed tasks. This consumes context that could be used for future work. The goal is to compact the current Manager session only after a task is fully accepted, while keeping durable project information outside the conversation.

This proposal does not authorize implementation.

## 2. Required behavior

The Manager may consider context compaction only after all of the following are true:

1. The Developer has reported completion.
2. The Tester has reported PASS and all required checks are complete.
3. The Manager has presented the result to the CEO.
4. The CEO has explicitly accepted the completed task.
5. The task's durable record is saved and verified in the repository.

If any condition is false, do not compact.

## 3. Durable information required before compaction

Before attempting compaction, verify that the repository already contains the information needed to continue work without relying on the old conversation:

- Task ID and final status.
- Relevant branch name and final commit SHA, when applicable.
- Developer completion report.
- Tester report and test outcome.
- Decisions, constraints, and architectural facts that future tasks need.
- Known limitations, unresolved issues, deferred work, and pending CEO decisions.

Do not duplicate large logs unnecessarily. Link to existing reports where possible. Do not invent missing values; report them as missing.

## 4. Execution rules

1. Confirm the acceptance conditions above.
2. Verify the durable task record exists and is readable.
3. Check the installed Claude Code documentation and the repository's current orchestration to identify a supported way to invoke `/compact` in the **current Manager session**.
4. Do not assume a normal text instruction, shell command, or hook can invoke a slash command. Verify the supported mechanism first.
5. If supported, compact the current session. Do not start a replacement session as part of this proposal.
6. After compaction, continue from the saved task/project records.
7. If compaction is unavailable or fails, leave the task completed, report the failure, and continue safely. Never rerun the completed task just because compaction failed.

## 5. Hard guardrails

- CEO approval is mandatory; Developer PASS or Tester PASS is not sufficient.
- Never compact during active, blocked, partially completed, or CEO-waiting work.
- Never change task status because compaction succeeds or fails.
- Never use the conversation as the sole source of truth for project state.
- Do not change Developer or Tester responsibilities.
- Do not create a new Manager session automatically.
- Do not modify instructions, hooks, scripts, or runtime behavior before explicit CEO approval of an implementation plan.

## 6. Minimal implementation plan requested

Keep implementation small and split it into independently reviewable steps:

### Step A — Architecture inspection only
- Locate the Manager workflow and task-completion/CEO-approval boundary.
- Identify how task reports and durable state are stored.
- Check the installed Claude Code version and official supported compaction interfaces.
- Produce findings only; make no code or configuration changes.

**Acceptance:** The report names the exact files and verified mechanism, or clearly states that no supported programmatic mechanism was found.

### Step B — Persisted-state readiness check
- Define the smallest checklist or validation that confirms the required task record exists.
- Reuse existing files and conventions; do not introduce a new database or service.
- Add no automatic compaction yet.

**Acceptance:** A completed task cannot pass the readiness check if a required record is missing.

### Step C — Approval-gated compaction
- Only after Step A and Step B are approved, implement the verified mechanism.
- Trigger it only after explicit CEO acceptance.
- Keep failure handling separate from task completion.

**Acceptance:** No compaction before CEO approval; failure never repeats or reopens a completed task.

### Step D — Verification
Test at least:
- Developer PASS but no CEO approval: no compaction.
- Tester PASS but CEO has not accepted: no compaction.
- CEO accepts but a required record is missing: no compaction; report what is missing.
- CEO accepts and records are complete: compaction uses the verified current-session mechanism.
- Compaction fails: task remains completed and is not rerun.

## 7. Token and scope constraints

- Prefer existing repository records and existing orchestration.
- No additional LLM call should be introduced solely to summarize or compact context.
- Do not add an agent, service, database, or dashboard.
- Implement only the smallest approved step; do not bundle unrelated refactors.

## 8. Request to the Project Manager

Review this proposal against the actual repository and installed Claude Code capabilities. Return:
1. Relevant files and current workflow.
2. Verified technical mechanism and limitations.
3. Smallest implementation plan, divided into the steps above.
4. Risks and tests.

Wait for explicit CEO approval before changing any runtime behavior.

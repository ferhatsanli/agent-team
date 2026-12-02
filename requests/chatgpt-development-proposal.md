# ChatGPT Development Proposal

**Type:** Development request / proposal  
**Status:** Awaiting Project Manager review and CEO approval  
**Author:** ChatGPT (external reviewer)  
**Target:** `ferhatsanli/agent-team`

## Proposal: Compact the Manager session after CEO-approved tasks

### Context

The current workflow uses a separate Claude Chat session as the Planner / prompt engineer. The Planner creates task files, which are pushed to the project repository. The CEO then tells the Project Manager that a new task is available. The Manager coordinates the Developer and Tester agents, handles their reports, and asks the CEO for any required decisions or device-test confirmation.

Over time, the Manager's conversation context can accumulate details from completed tasks. This may increase context usage and leave less room for future work.

### Suggested behavior

After a task has successfully passed the existing workflow and the CEO explicitly confirms that the result is accepted, the Manager should consider running Claude Code's `/compact` command in the **current Manager session**.

The intended sequence is:

1. Developer completes the task and reports its result.
2. Tester reports PASS and completes any required device checks.
3. The Manager presents the outcome and any required confirmation to the CEO.
4. The CEO explicitly approves the completed task.
5. Before compacting, the Manager ensures that durable task information is already recorded in the repository, including:
   - Task status and task ID.
   - Relevant branch and final commit.
   - Developer and Tester reports.
   - Important architectural decisions or constraints discovered during the task.
   - Unresolved issues, deferred work, and pending CEO decisions.
6. The Manager runs `/compact` in its existing session.
7. The Manager continues using the same session for subsequent tasks.

### Guardrails

- **CEO approval is mandatory.** Developer PASS or Tester PASS alone must not trigger compact.
- Do not compact while a task is in progress, blocked, waiting for CEO input, or awaiting device testing.
- Do not change a task's DONE status because compact fails or cannot be run. Task completion and context maintenance must remain separate concerns.
- Never rely on the compacted conversation as the only record of important project state. Repository task files and reports remain the source of truth.
- Do not automatically start a new session as part of this proposal. Prefer preserving the current Manager session and its Remote Control continuity.
- Avoid modifying the Developer and Tester workflow unless the Project Manager determines that a change is necessary and obtains CEO approval.

### Technical investigation requested

Please review the current Claude Code capabilities and this repository's Manager workflow to determine the supported and reliable way to invoke `/compact` after CEO approval.

In particular, verify whether the Manager can invoke the slash command programmatically from its current session, or whether a supported hook / orchestration pattern is needed. Do not assume that merely instructing the Manager to run the command guarantees execution.

Also consider what should happen if compact is unavailable, fails, or the session is near its context limit. The task must remain completed, and the Manager should report the context-maintenance issue without repeating the task.

### Scope of this request

This document is a proposal for the Project Manager / Claude AI to review and refine. It is **not authorization to implement or activate the behavior**.

Please:
1. Assess the proposal against the existing architecture.
2. Identify conflicts, missing details, and technical limitations.
3. Recommend the smallest safe implementation.
4. Present the implementation plan to the CEO for explicit approval.

Do not change agent instructions, scripts, hooks, or runtime behavior until the CEO approves the proposed implementation plan.

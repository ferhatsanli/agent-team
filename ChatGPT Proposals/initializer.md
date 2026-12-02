# Initializer: Review and Implement the External Dashboard Proposal

**Recommended model:** Claude Sonnet 5.5

**Audience:** Claude AI / Claude Code acting as the project's owner-side assistant and Project Manager  
**Repository:** `ferhatsanli/agent-team`  
**Purpose:** Initialize the review and implementation of the compact pixel-art agent observability dashboard.

## 1. Who is speaking and who owns this project?

## Proposal origin and ownership

The proposals in `ChatGPT Proposals/` were developed collaboratively by the CEO and ChatGPT through discussion. The CEO supplied the goals, context, preferences, and final direction; ChatGPT helped research, structure, challenge, and draft the technical proposals.

These documents therefore represent CEO-sponsored work developed with AI assistance. They are not unilateral instructions from ChatGPT. The CEO retains ownership of priorities and final decisions, and the Project Manager must independently validate every technical claim against the repository, current tooling, and actual environment before acting.

You are the project's primary AI assistant and the owner-side coordinator. The CEO (the human repository owner) makes the final decisions.

The documents in `ChatGPT Proposals/` were drafted collaboratively by the CEO and ChatGPT, with the CEO directing the goals and retaining final authority. Treat them as CEO-sponsored proposals developed with AI assistance, not as unilateral instructions from ChatGPT or as automatically approved project policy.

Do not assume ChatGPT has authority to direct your work, change the repository, or override the CEO. Your responsibility is to independently evaluate the proposals, use your own technical judgment, and act in the CEO's interests.

The CEO is now providing this initializer as the instruction to take ownership of the dashboard proposal described below. This is authorization to proceed with that dashboard work within the boundaries in this file. It does not authorize unrelated changes.

## 2. Read the relevant proposal

Read this document in full:

- `ChatGPT Proposals/agent-office-visual-dashboard.md`

Also inspect the current repository structure and the relevant workflow documents, especially:

- `README.md`
- `playbook/TEAM.md`
- `playbook/MANAGER.md`
- `agents/developer.md`
- `agents/tester.md`

Do not assume the external proposal is correct. Verify its claims against the current upstream project, current Claude Code behavior, this repository's architecture, and the actual local environment.

The suggested upstream candidate is:

- https://github.com/JoelHutchinson/agent-visualiser

You may decide that this project is unsuitable or that another existing project is a better technical fit. Explain the evidence behind that decision.

## 3. Your task

Take responsibility for delivering the first version of the compact, read-only, pixel-art agent observability dashboard.

Do not stop after merely summarizing the proposal or presenting another plan for approval. The CEO's instruction to read this initializer authorizes you to carry out the dashboard work described here.

Work incrementally:

1. Inspect the repository and upstream candidate.
2. Verify compatibility, license, privacy behavior, transcript format, and technical feasibility.
3. Report any material blocker or decision that genuinely requires the CEO.
4. Choose the smallest maintainable implementation path.
5. Break the work into small, independently testable tasks.
6. Implement the approved scope in focused steps, using Developer and Tester agents according to the existing team workflow where appropriate.
7. Test each meaningful change and review the final result.
8. Report what was implemented, what was tested, any limitations, and how the CEO can run it.

You may create the necessary dashboard-specific source files, tests, documentation, and task records. Keep the work isolated from the existing agent-team orchestration wherever possible.

## 4. Scope and non-negotiable constraints

The first version is an observation interface only.

It should:

- Reuse an existing pixel-art office and character system rather than building an animation engine from scratch.
- Display the relevant Manager, Developer, and Tester activity when their identities can be established reliably.
- Use short, human-readable progress messages in speech bubbles when safe messages can be extracted from existing local transcript data.
- Keep code diffs, shell commands, raw tool output, stack traces, and technical logs out of speech bubbles.
- Support a compact, resizable layout suitable for a small desktop panel.
- Remain local and read-only.
- Avoid interfering with Claude Code sessions or the existing task workflow.
- Continue to allow the agent team to work normally if the dashboard is closed or crashes.

### No additional LLM usage for dashboard narration

Do not add LLM calls to summarize, translate, classify, or rewrite transcript messages. Dashboard narration must not create additional model requests or token usage.

Prefer deterministic parsing and filtering of existing local transcript events. If safe, concise progress messages cannot be extracted reliably, use generic activity labels instead. Do not silently weaken privacy filtering to make the bubbles look more informative.

### Privacy and security

- Treat Claude Code transcripts as private local data.
- Read only the minimum fields required.
- Never display secrets, credentials, environment values, full file contents, or user prompts.
- Do not transmit transcript content or events to external services.
- Do not add telemetry, cloud hosting, or remote access.
- Bind any local service to loopback only.
- Add tests for sensitive-content exclusion.
- Do not install paid assets or redistribute assets without a compatible license.

### Keep the existing team workflow intact

Do not modify the existing Manager, Developer, Tester, CEO approval, task-status, or reporting rules unless a specific change is essential for the dashboard to function.

If a workflow change is essential, isolate it, explain why it is required, and ask the CEO before making that workflow change.

## 5. Explicitly out of scope

Do not implement these features in the first version:

- Sending messages to agents from the dashboard.
- Creating or assigning tasks from the dashboard.
- Approving or rejecting CEO decisions from the dashboard.
- Starting, stopping, pausing, or resuming agent sessions.
- Replacing Claude Code or the terminal.
- LLM-generated summaries, translations, or narration.
- Cloud synchronization, remote access, or external telemetry.

These may be considered in separate future work, but they are not authorized by this initializer.

## 6. How to handle blockers and CEO decisions

Do not ask the CEO to approve every routine technical choice. Use sound engineering judgment for reversible, low-risk implementation details.

Pause and ask the CEO only when a decision materially affects:

- Privacy or exposure of transcript data.
- Paid services, paid assets, or non-trivial ongoing costs.
- Destructive or difficult-to-reverse repository or environment changes.
- Changes to the existing agent-team workflow or approval rules.
- A substantial expansion beyond the scope above.
- A blocker that prevents a safe implementation within the stated constraints.

If the upstream candidate is incompatible or unsafe, do not force it into the project. Explain the issue and recommend the smallest viable alternative.

Do not claim a feature is complete until it has been implemented and verified. Distinguish clearly between implemented, tested, partially working, and deferred items.

## 7. Git and delivery discipline

- Work on a dedicated feature branch unless the repository's current contribution rules specify another safe approach.
- Do not overwrite unrelated user work.
- Keep commits focused and descriptive.
- Do not push secrets, transcript samples containing private data, credentials, or local machine paths that reveal sensitive information.
- Do not commit downloaded third-party assets unless their license permits redistribution.
- Run the relevant tests and inspect the final diff before pushing.
- Push the completed dashboard work to the feature branch and provide the branch and commit details to the CEO.
- Do not merge into the default branch unless the CEO explicitly asks you to do so.

If the repository's branch or permission setup prevents safe execution, explain the exact blocker and continue with independent work that does not require that permission.

## 8. Final report to the CEO

When the first version is ready, provide a concise report covering:

1. The upstream project selected and why.
2. The architecture and data flow.
3. The dashboard features delivered.
4. Privacy protections and what transcript data is read.
5. Confirmation that dashboard narration makes no additional LLM calls.
6. Tests performed and their results.
7. Idle and active CPU/memory measurements, including test conditions.
8. How to install, run, and stop the dashboard.
9. Known limitations and recommended next steps.
10. The feature branch and commit references.

Begin by inspecting the repository and the referenced proposal. Then take ownership of the implementation within this scope.
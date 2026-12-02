# Proposal: Compact Pixel-Art Agent Observability Dashboard

**Type:** Development request / proposal  
**Status:** Awaiting Project Manager review and CEO approval  
**Author:** ChatGPT (external reviewer)  
**Target:** `ferhatsanli/agent-team`  
**Suggested upstream project:** [JoelHutchinson/agent-visualiser](https://github.com/JoelHutchinson/agent-visualiser)

## 1. Goal

Provide the CEO with a small, visual, pixel-art office that shows what the Claude Code Manager, Developer, and Tester agents are doing, without requiring the CEO to keep the terminal visible.

The dashboard should make the team's activity understandable at a glance. It is an observation interface first, not a replacement for Claude Code and not a new agent orchestrator.

The desired experience is:

- Each active agent is represented by a character in an office.
- The character's pose, location, and status indicate its current activity.
- Short speech bubbles explain the agent's work in natural language.
- Technical details such as source-code diffs, shell commands, stack traces, and raw tool output do not appear in speech bubbles.
- The office occupies a compact, configurable part of the screen. The initial layout should be suitable for roughly 10–20% of the available screen area, while allowing the CEO to resize or expand it.
- The dashboard is read-only in the first version.

## 2. Recommended implementation approach

Do **not** build the office, character animation system, or transcript monitoring system from scratch.

Use **Agent Visualiser** as the initial upstream candidate:

- Repository: https://github.com/JoelHutchinson/agent-visualiser
- It already monitors Claude Code session transcript files under `~/.claude/projects/*.jsonl`.
- It understands agent hierarchies and subagent activity.
- It already provides a pixel-art office, character animations, activity indicators, and event bubbles.
- Its current event bubbles represent activity categories such as research, code, and bugs. They do **not** yet provide the exact natural-language progress messages requested here.

The implementation should therefore be an adaptation of the existing project, not an assumption that all requested behavior already exists.

Before implementation, the Project Manager must inspect the upstream repository's current code, protocol, data model, license, and supported Claude Code transcript formats. Confirm that the selected upstream revision still works with the installed Claude Code version.

Prefer a fork or a clearly isolated local adaptation that keeps upstream changes understandable and maintainable. Do not copy paid art assets. Preserve upstream license notices and comply with the license for every code or art asset used.

## 3. Version 1: read-only observation

Version 1 must only observe existing agent activity. It must not send messages to agents, create tasks, approve actions, or control the Manager workflow.

### 3.1 Agent representation

- Show the Manager, Developer, and Tester as distinct agents when their sessions or subagent relationships can be identified reliably.
- Show subagents under the agent that spawned them when the transcript data supports that relationship.
- Use existing Agent Visualiser character and office behavior wherever possible.
- Show a clear state such as working, researching, coding, testing, waiting for the CEO, completed, or error only when the underlying event supports that state.
- Do not invent activity or infer a successful result from silence.

If the current workflow's separate Claude Code sessions cannot be reliably associated with the correct role, show the session identifier or a neutral agent label rather than guessing. Role mapping must be configurable and documented.

### 3.2 Speech-bubble content

Speech bubbles are for short, human-readable progress communication. They are not terminal windows.

Examples of the intended style:

- Manager: "Yeni görevi Developer'a iletiyorum."
- Developer: "Login ekranındaki hata kontrolünü düzeltiyorum."
- Tester: "Değişikliği test ediyorum."
- Manager: "Testte iki sorun bulundu. Developer'a geri gönderdim."
- Developer: "Düzeltmeler tamamlandı. Yeniden test edilebilir."
- Tester: "Kontroller geçti. Görev tamamlandı."

These are examples of the desired presentation, not messages that the dashboard should fabricate.

**Important: do not add an LLM summarization call to create these messages.** The initial implementation must not generate additional model requests or consume additional LLM tokens for dashboard narration.

Investigate the existing Claude Code transcript data and determine which assistant-authored plain-text messages can be safely reused. The adapter should select only suitable human-readable text and must exclude:

- Tool-use payloads and tool-result payloads.
- Source-code diffs and code blocks.
- Shell commands and raw terminal output.
- Stack traces and machine-generated logs.
- Large structured JSON/XML payloads.
- User prompts and private instruction content.
- File contents, secrets, credentials, and environment values.

Do not assume every assistant text block is a progress message. Some are long final answers, internal coordination, or technical explanations. Apply deterministic filtering and conservative truncation. If a message cannot be classified safely, show a generic activity label such as "Kod üzerinde çalışıyor" rather than exposing raw content.

If the current transcript format does not provide enough safe, concise progress text, report that limitation to the CEO before proposing a more invasive solution. Do not silently introduce an LLM call or change the agent prompts to force new messages.

### 3.3 Technical details stay separate

The main office view must not display code diffs, full file paths, command lines, or raw tool output inside character speech bubbles.

For the first version, the office may show only short activity labels and selected safe progress text. A separate expandable details view may be proposed for later work, but it is not required to complete the first version.

The dashboard must not copy full transcript contents into a new log store unless a concrete need is demonstrated. Prefer transient, minimal event data.

### 3.4 Compact display

- Provide a compact default layout suitable for a small desktop panel or a narrow browser window.
- Make the view resizable or provide a simple zoom/scale control.
- Keep essential character status and speech bubbles legible at the compact size.
- Avoid making the office depend on a full-screen view.
- Preserve a way to expand the office temporarily when the CEO wants more detail.

Do not hardcode a percentage of screen area if the upstream layout cannot support it reliably. First inspect the existing layout and recommend the smallest practical implementation.

## 4. Data flow and token-cost requirements

The intended architecture is:

```
Claude Code sessions
       |
       v
Existing local transcript files / supported hooks
       |
       v
Agent Visualiser adapter
       |
       v
Filtered, minimal activity and progress events
       |
       v
Local pixel-art office UI
```

Requirements:

- Reuse existing local transcript data or supported local events.
- Do not call an LLM to summarize, translate, classify, or rewrite messages.
- Do not add a cloud service or external telemetry.
- Keep the dashboard local and bind its service to loopback only (127.0.0.1), subject to upstream verification.
- Keep the dashboard read-only with respect to agent sessions and project files.
- The dashboard must not block, slow down, or change the behavior of Claude Code agents.
- If the dashboard stops or crashes, the agent team must continue working normally.

The goal is **zero additional LLM token usage caused by the dashboard**. This does not mean zero CPU, memory, disk, or GPU usage. Measure actual resource consumption on the CEO's MacBook instead of promising an unverified percentage.

## 5. Performance and resource constraints

Prioritize low resource usage over decorative effects.

- Prefer the upstream renderer and event model instead of introducing another rendering engine.
- Process transcript updates incrementally; do not repeatedly parse complete session histories.
- Use event-driven updates rather than continuous polling where practical.
- Provide a configurable frame-rate cap and reduced-motion or idle behavior.
- Avoid unnecessary background animation when no agent is active.
- Bound in-memory event history.
- Do not add a database unless the implementation demonstrates that one is necessary.

Record baseline and post-change CPU and memory usage during an idle period and during a representative multi-agent task. Report the test conditions and measurements.

## 6. Privacy and security

Claude Code transcripts may contain prompts, tool arguments, file contents, paths, and sensitive values.

- Treat transcript data as private local data.
- Parse only the fields needed for the office view.
- Apply an explicit allowlist for displayed message content.
- Never expose secrets, credentials, environment variables, or full file contents.
- Do not transmit transcript content or events outside the local machine.
- Do not add analytics, telemetry, remote hosting, or a relay in Version 1.
- Keep the UI read-only and the local service bound to loopback.
- Document exactly which transcript fields are read and which information can appear in the UI.

If safe filtering cannot be demonstrated with tests, disable natural-language bubbles and fall back to generic status indicators.

## 7. Explicitly out of scope for Version 1

Do not implement any of the following in this proposal's first version:

- Sending a message to an agent from a character.
- Giving an agent a new task from the dashboard.
- Approving or rejecting CEO decisions from the dashboard.
- Starting, stopping, pausing, or resuming agent sessions.
- Replacing the terminal or Claude Code interface for development work.
- LLM-generated summaries, translations, or narration.
- Cloud synchronization or remote access.
- A custom office or animation engine built from scratch.

The architecture should avoid blocking future interaction features, but no interactive agent-control mechanism should be added now.

## 8. Future direction: direct agent communication

A later, separate proposal may add the ability to select an agent and communicate with it from the visual interface.

Possible future capabilities include:

- Open a conversation with the selected agent.
- Send a task or instruction.
- Respond to a request for CEO input.
- Approve or reject a pending decision.

These actions change the agent workflow and may have security and permission implications. They must use supported Claude Code mechanisms, preserve the CEO approval rules, and be designed and approved separately. Version 1 must not contain hidden or partial implementations of these actions.

## 9. Small implementation stages

The Project Manager should review the upstream project and propose small, independently testable tasks. Do not ask a small model to implement the entire dashboard adaptation in one task.

Suggested order:

1. **Upstream compatibility review:** inspect the repository, license, transcript parser, event protocol, and current compatibility. No code changes.
2. **Local prototype:** run the unmodified upstream project against a disposable or suitable local Claude Code session. Confirm that the office correctly displays the existing agent hierarchy and activity.
3. **Role mapping:** identify Manager, Developer, and Tester reliably. Add only the smallest required mapping.
4. **Progress-message investigation:** inspect real transcript examples and document which assistant-authored text can be safely selected without an LLM.
5. **Safe message adapter:** implement filtering and truncation behind tests. If reliable extraction is not possible, retain generic activity labels.
6. **Compact layout:** adapt the existing UI for a small, resizable display.
7. **Performance and privacy verification:** test incremental updates, filtering, local-only operation, idle behavior, and resource usage.
8. **CEO review:** demonstrate the read-only dashboard and report limitations before considering any future interaction work.

Each stage should have its own task file, measurable acceptance criteria, and focused test scope. Do not combine unrelated stages into one large implementation task.

## 10. Acceptance criteria for Version 1

Version 1 is acceptable only when all applicable criteria below are demonstrated:

- The dashboard uses the existing upstream office and character system rather than a newly built replacement.
- It observes the relevant local Claude Code sessions and represents agents without guessing their identities.
- The main view is usable in a compact, resizable layout.
- Speech bubbles contain only short, safe, human-readable progress text or generic activity labels.
- Code diffs, commands, raw tool output, secrets, and user prompts are not shown in speech bubbles.
- No LLM request is made for dashboard summaries, translations, or message generation.
- The dashboard does not change agent behavior or control the task workflow.
- The dashboard remains local and read-only.
- Agent work continues normally if the dashboard is closed or crashes.
- Tests cover message filtering and sensitive-content exclusion.
- CPU and memory measurements are reported for idle and representative active use.
- Upstream license and asset requirements are documented and respected.

## 11. Project Manager review and approval process

This document is a proposal only. It does **not** authorize implementation, installation, configuration changes, or changes to the existing agent-team workflow.

Please:

1. Inspect the current upstream Agent Visualiser implementation and verify the claims in this proposal.
2. Inspect the existing agent-team architecture and determine how its Manager, Developer, and Tester sessions could be observed.
3. Identify technical limitations, privacy risks, compatibility concerns, and any assumptions that are not supported by the code.
4. Recommend whether Agent Visualiser is still the best base or whether another existing project is a better fit.
5. Divide the work into small tasks with clear acceptance criteria and minimal dependencies.
6. Present the findings and proposed implementation plan to the CEO.
7. Wait for explicit CEO approval before changing files, installing the dashboard, changing Claude Code settings, or creating runtime hooks.

Do not modify the existing Manager, Developer, Tester, task, or reporting workflow as part of the review.

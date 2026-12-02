# Proposal: Agent Office Visual Dashboard

**Recommended model:** Claude Sonnet 5.5

**Type:** Development proposal, based on an existing open-source project  
**Status:** Awaiting Project Manager review and explicit CEO approval  
**Primary goal:** Let the CEO observe the existing agent team through a lightweight visual interface instead of relying on terminal output.

## Proposal origin and ownership

The proposals in `ChatGPT Proposals/` were developed collaboratively by the CEO and ChatGPT through discussion. The CEO supplied the goals, context, preferences, and final direction; ChatGPT helped research, structure, challenge, and draft the technical proposals.

These documents therefore represent CEO-sponsored work developed with AI assistance. They are not unilateral instructions from ChatGPT. The CEO retains ownership of priorities and final decisions, and the Project Manager must independently validate every technical claim against the repository, current tooling, and actual environment before acting.

## 1. User goal

Create a small 2D pixel-art office where the existing agents appear as characters. The office should make it easy to understand who is working, waiting, testing, or reporting.

The visual dashboard is initially **read-only**. The existing Manager and agents remain responsible for all task execution and decisions.

The dashboard should eventually reduce dependence on the terminal. Direct interaction with agents (chat, task assignment, approvals) is a possible later phase, not part of the first implementation.

## 2. Reuse an existing project; do not build the office from scratch

Investigate the previously identified project:

- Candidate: `JoelHutchinson/agent-visualiser`
- Repository: https://github.com/JoelHutchinson/agent-visualiser

Before selecting it:
1. Verify that the repository still exists and is maintained sufficiently for our needs.
2. Inspect its current license and the licenses of bundled assets.
3. Inspect its data sources and whether it reads Claude Code session data locally.
4. Verify whether its current event model can identify our Manager, Developer, and Tester sessions.
5. Check installation/runtime requirements and whether it can run locally without a cloud service.
6. Compare its current capabilities with this proposal.

Do not assume features described in earlier research still exist. If this candidate is unsuitable, report why and recommend the closest compatible alternative. Do not copy code or assets until license compatibility is confirmed.

## 3. Strict resource and token constraints

The dashboard must not create additional LLM usage just to visualize agent activity.

- No LLM calls for summarization, translation, classification, or animation.
- Read existing structured session records or supported local events (for example, JSONL or hooks), after verifying the actual format.
- Parse and filter data deterministically.
- Reuse text that agents already produced. Do not generate new summaries.
- Do not use screen recording or OCR when structured local records are available.
- Run locally; no cloud backend or telemetry should be required.
- Prefer event-driven updates and incremental reads; do not repeatedly parse entire session histories.
- Pause or reduce rendering when the dashboard is hidden or idle.
- Prefer 2D rendering and a configurable low frame-rate limit.
- Avoid unnecessary dependencies, background polling, and persistent high-frequency timers.

Zero additional LLM tokens is a design requirement. CPU, memory, and GPU usage are not zero; they must be measured on the target Mac before claiming the dashboard is lightweight.

## 4. Information design

### 4.1 Office view

- Display existing agents as distinct characters at workstations or relevant areas.
- Character movement and animation must reflect real observed events; never invent activity for visual effect.
- Show a clear status for each agent, such as working, waiting, testing, blocked, or completed, only when supported by source data.
- Make the office usable at a small window size and avoid requiring a full-screen view.

### 4.2 Speech bubbles

Speech bubbles are small and must contain short, human-readable progress messages, not raw technical output.

Examples of the intended style:
- "Görevi inceliyorum."
- "Login ekranındaki hatayı düzeltiyorum."
- "Değişiklik tamamlandı; test için gönderiyorum."
- "Testler başarılı."
- "Bir karar için CEO onayı bekliyorum."

These are examples of style only, not messages to display as live events.

Rules:
- Prefer concise natural-language messages already present in the agent's existing output.
- Do not put source code, line-by-line diffs, stack traces, JSON payloads, or long terminal output in speech bubbles.
- Do not ask an LLM to rewrite technical output into Turkish.
- If no suitable human-readable message exists, show a neutral status label derived deterministically (for example, "Kod üzerinde çalışıyor") or show no bubble.
- Never present an invented message as a real agent statement.

### 4.3 Technical detail panel

Keep technical information separate from speech bubbles:
- Raw logs and tool activity.
- Build/test results.
- File changes and diffs.
- Errors and stack traces.

The detail panel may be opened when needed. The office view should remain uncluttered.

## 5. Window and display behavior

- First release should support a compact, resizable window or panel.
- It should be useful without covering the user's main coding/work area.
- Do not assume a specific screen percentage; provide a sensible default and allow resizing.
- Avoid always-on-top behavior unless it is optional and explicitly approved.
- Ensure text remains readable at the minimum supported size.

## 6. Data flow and failure isolation

Preferred architecture:

1. Existing Claude Code agents continue running unchanged.
2. A local monitor reads verified structured session events incrementally.
3. A small deterministic adapter maps source events to a minimal dashboard event schema.
4. The dashboard renders character state, speech bubbles, and optional technical details.

The dashboard is a consumer of events, not the authority for agent state.

- If the dashboard or monitor exits, agent execution must continue unaffected.
- The dashboard must never write to agent sessions or issue commands in this phase.
- Do not store more transcript content than necessary.
- Handle missing, malformed, or rotated session files without crashing.
- Clearly distinguish unknown state from idle or completed state.

## 7. Small implementation stages

Do not implement the full dashboard in one task. Use the following sequence, with review and approval between stages.

### Stage A — Compatibility and license inspection (read-only)
- Inspect the candidate repository, license, assets, data source, and runtime.
- Inspect our current agent/session naming and local session data format.
- Produce a compatibility table and identify gaps.
- Make no changes to either repository.

**Acceptance:** A documented go/no-go recommendation backed by verified files and license details.

### Stage B — Minimal local event reader
Only after approval:
- Read a small sample of real local session data.
- Parse only the fields required to identify agent, timestamp, event type, and existing message text.
- Add tests using sanitized fixture data.
- Do not launch a UI or modify agent behavior yet.

**Acceptance:** Correctly parses fixtures, tolerates malformed lines, and makes no network or LLM requests.

### Stage C — Read-only visual integration
Only after approval:
- Fork or integrate the selected licensed project.
- Map verified events to agent states.
- Keep the dashboard read-only and locally hosted.
- Do not add chat, task assignment, or approval controls.

**Acceptance:** Real agent activity appears without changing how agents execute tasks.

### Stage D — Human-readable speech bubbles
Only after approval:
- Display suitable existing agent messages.
- Apply deterministic length limits/truncation.
- Keep code diffs and technical logs in the detail panel.
- Do not call an LLM to rewrite messages.

**Acceptance:** No code diff or raw tool payload appears in a speech bubble; displayed text is traceable to an existing message or an explicitly labeled deterministic status.

### Stage E — Resource measurement and compact layout
Only after approval:
- Add configurable frame-rate and idle behavior.
- Test compact window sizes.
- Measure idle and active CPU, memory, and GPU usage on the target Mac.
- Report test conditions and measured values; do not claim a percentage before measuring.

**Acceptance:** Measurements are documented and the dashboard remains optional and non-blocking.

### Future phase — Direct agent interaction
Out of scope for this proposal. Chat, task assignment, approval, and terminal replacement require a separate security and architecture proposal. Do not add controls that appear functional but do not actually communicate with the Manager.

## 8. Request to the Project Manager

Start with Stage A only. Inspect the candidate project and our current agent setup, then report:
1. License and asset compatibility.
2. Whether the project can observe our actual agent sessions.
3. Which event fields and message text are available without LLM calls.
4. Required changes for compact display and Turkish speech bubbles.
5. Runtime/dependency risks and a test plan.

Do not fork, install, modify, or implement anything until the CEO explicitly approves the Stage A recommendation and next step.

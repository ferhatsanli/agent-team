# 0001 developer round 1
Result: PASS
Commit: see `git log -1 feat/dashboard-log-panel` (this report is in the same commit)
Did:
- Secret mask `dashboard/src/shared/mask.ts` (key=value secrets, Authorization/Bearer, sk-/ghp_/gho_/ghs_/github_pat_/xox/AIza/AKIA, 32+ char runs). Applied to log lines, bubble text and subagent names (spawn description).
- Transcript adapter emits live-only `log` signals (option `log`, on only in the daemon's live parser, off for record/replay): every tool_use start of every agent with target per tool (`logTarget`, home as `~`), `<tool> failed` on is_error (output never read), and every accepted note. Empty-after-mask lines dropped.
- Protocol: new `{ kind: 'log', agentId, text, tool?, failed?, ts }` message; old messages unchanged. Hub forwards it like `say` (current session, known agent only), never in the model/snapshot, ignored on adopt.
- Web: log panel in `App.vue` + helpers `web/src/office/log.ts` (200-line memory buffer, role tag PM/DEV/TEST/BOSS or agent name, height 12-70% default 28% in localStorage with try/catch, pointer-events drag for mouse and touch, follows unless scrolled up, mask-image fade with -webkit- fallback, failed lines in var(--bug), no box).
- Bubbles: 20 s (or until the same agent's next bubble), fade over last 2 s (`bubbleOpacity` in fx.ts). Speech filter now takes the first passing line of any number of lines.
- Version 0.2.0; README "Agent team changes" updated.
Checks:
- npm test -> 15 files, 234 tests passed (new: mask.test.ts, log-flow.test.ts, log-panel.test.ts)
- npm run typecheck -> clean
- npm run build -> built
Problems: none. Notes / decisions:
- Detail hook: the tower view's Detail mode (button reads "Overview") got `detail()` on OfficeView; panel shows only there. The mega (LimeZu) view has no Detail view and shows no panel (out of scope; no pack installed on this Mac, so the live view is the tower).
- Long-run rule: a run that starts with "/" is read as a path and only its 32+ char segments are masked, otherwise every file path in the log would become `***`. Unbroken 32+ runs (and token runs with slashes not starting with "/", e.g. AWS secrets) are still masked; tested.
- Filter change means multi-line texts now give a bubble from their first clean line (old tests "long report" / "secret on line two" moved to the new behavior, as the task asks).
- I could not run the daemon for a smoke test here (sandbox blocked background runs); not verified in a browser.
Next: tester, run `dashboard/run.sh` and check in the browser: log lines appear in Detail view and hide in Overview, top-edge drag resizes (mouse), fade at the top and no background/border, failed lines red, scrolling up stops follow. Then the four CEO dialogs from the task.

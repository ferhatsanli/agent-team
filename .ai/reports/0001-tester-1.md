# 0001 tester round 1 (second try)
Result: FAIL
Checks:
- git pull --ff-only: up to date, developer commit present.
- `npm test --prefix dashboard`: 15 files, 234 tests passed. (`npm --prefix dashboard test` was denied by the permission system; the `npm test --prefix dashboard` form ran.)
- `npm run typecheck --prefix dashboard`: clean. `npm run build --prefix dashboard`: built.
- Code review against "Done when": log signal per tool_use with per-tool target, `<tool> failed` without reading output, notes as log lines, mask applied in `logLine`, bubbles and spawn names; log on only in daemon live options (`LIVE` in transcripts.ts), not in record/replay; hub forwards `log` like `say`, never in model/snapshot; panel only when `detail()`; no box, mono 12px, text-shadow, mask-image with -webkit- fallback; 6px ns-resize grip, 12-70%, default 28%, localStorage in try/catch, pointer events; 200 line buffer; bubble 20 s with 2 s fade; speech filter takes first passing line; version 0.2.0; README updated. No privacy issue found (prompts and tool outputs not read).
- Not verified by me: mega view has no panel (developer says out of scope).
Device test (dashboard/run.sh --no-open, CEO used the browser):
1. Detail view shows log lines: Geçti
2. Drag top edge resizes: Geçti
3. Fade, no box or background: Geçti
4. Speech bubbles stay long enough: Kaldı. CEO said: "ikon gordum developer'in kafasinin ustunden ucan" (saw an icon flying above the developer's head; no readable bubble).
Logcat: not applicable (no phone).
Problems:
- Check 4 failed. The CEO saw a flying counter icon, not a speech bubble, so bubble duration could not be judged. Either no agent note passed the speech filter during the test (then the test is inconclusive and needs a run where an agent writes a note), or bubbles do not render in the tower Detail view. Look at `dashboard/web/src/office/fx.ts` `say` and its callers in `tower.ts`/`App.vue` (case 'say') and confirm a bubble shows for a live `say` message, with the 20 s life and 2 s fade.
- I could not stop the dashboard: `kill 33547` and `pkill -f dashboard/dist` were denied. Port 4580 (pids 33547, 48212) is still running; the Project Manager should stop it.
Next: developer, check the bubble path for a live `say` (add a test or a manual `say` message through the hub if none exists) and report what was found; then tester repeats dialog 4.

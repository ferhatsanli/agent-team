# 0001 developer round 2
Result: PASS
Done:
- Checked the live bubble path end to end in code: transcript parser `say` (speech on in daemon `LIVE`) -> hub `say` (known agents only) -> `OfficeModel` `case 'say'` (agent not done) -> tower `onSay` -> `App.vue` host -> `fx.say`. Nothing is broken; the path was already covered up to `onSay` by tests.
- New test `dashboard/test/bubbles.test.ts` (fake DOM and frame clock): `fx.say` makes a `.say` element with the text over the agent, opacity 1 until 18 s, about 0.5 at 19 s, gone after 20 s; the same agent's next note replaces it at once, another agent's does not.
- The demo simulator (`?demo`) now sends a fixed plain note (say + log line) every 6 s for a random working agent, so bubbles and log lines can be checked without depending on what real agents write. The test checks the notes pass the speech filter and go to known agents.
- README "Agent team changes" mentions the demo notes and that an agent riding the elevator gets no bubble.
Findings (why the CEO saw no bubble):
- The flying icon the CEO saw is the count bubble (`fx.fly`), not a speech bubble.
- A note only becomes a bubble if a line passes the speech filter. Developer and tester notes are mostly technical (backticks, paths, commands such as `npm test`), so the filter drops them; during that test likely no note passed. So check 4 was inconclusive, not a render bug.
- Also no bubble when the agent is inside the elevator (invisible) at that moment (existing behavior, unchanged).
Checks: `npm test` 16 files, 237 tests passed; `npm run typecheck` clean; `npm run build` built.
Notes:
- Version stays 0.2.0: the task asks for exactly 0.2.0 and the branch is not merged yet.
- I could not count passing notes in the real transcripts (running a node script on them was not permitted); the reasoning above is from the filter rules.
Next: tester, repeat dialog 4 using the demo so a bubble surely appears: start `dashboard/run.sh`, open http://127.0.0.1:4580/?demo (the daemon serves the same web app; demo runs in the browser), switch to Detail, wait about 10 s and ask "Konuşma balonları okunacak kadar uzun kalıyor mu?". Then stop the dashboard (port 4580 was left running after round 1).

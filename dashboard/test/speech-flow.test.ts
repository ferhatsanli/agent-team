// Speech bubbles end to end: transcript line -> parser 'say' signal -> hub
// 'say' message. Synthetic fixtures only; no real transcript content.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Hub } from '../src/daemon/hub.js';
import type { Signal } from '../src/shared/events.js';
import type { ServerMessage } from '../src/shared/protocol.js';
import { parseRecording, toOtlpRecording } from '../src/shared/replay.js';
import { TranscriptParser } from '../src/shared/transcript.js';

const SESSION = 'sess-1';
const T = '2026-12-03T10:00:00.000Z';
const main = { sessionId: SESSION, timestamp: T };
const sub = (agentId: string) => ({ sessionId: SESSION, timestamp: T, isSidechain: true, agentId });

const assistant = (content: object[], base: object = main) => ({ ...base, type: 'assistant', message: { role: 'assistant', stop_reason: 'tool_use', content } });
const text = (t: string) => ({ type: 'text', text: t });
const spawn = (id: string, subagent_type: string) => ({
  type: 'tool_use', id, name: 'Agent', input: { description: `Run ${subagent_type}`, subagent_type, prompt: 'PRIVATE PROMPT with sk-abcdef1234567890' },
});
const userPrompt = (t: string) => ({ ...main, type: 'user', message: { role: 'user', content: t } });
const says = (sigs: Signal[]) => sigs.flatMap((s) => (s.kind === 'say' ? [{ agentId: s.agentId, text: s.text }] : []));

const feedAll = (p: TranscriptParser, lines: [object, string?][]) => lines.flatMap(([l, file]) => p.feed(l as Record<string, unknown>, file));

describe('parser speech', () => {
  it('is off by default, so recordings never carry text', () => {
    const p = new TranscriptParser(SESSION);
    expect(says(feedAll(p, [[assistant([text('Reading the task now.')])]]))).toEqual([]);
  });

  it('turns an agent note into a say for the right agent (root and subagent)', () => {
    const p = new TranscriptParser(SESSION, { speech: true });
    p.hint({ agentId: 'dev1', toolUseId: 'toolu_D', description: 'Run developer', agentType: 'developer' });
    const sigs = feedAll(p, [
      [assistant([text('Handing the task to the developer.'), spawn('toolu_D', 'developer')])],
      [assistant([text('Fixing the crash on the settings screen.')], sub('dev1')), 'dev1'],
    ]);
    expect(says(sigs)).toEqual([
      { agentId: SESSION, text: 'Handing the task to the developer.' },
      { agentId: 'toolu_D', text: 'Fixing the crash on the settings screen.' },
    ]);
  });

  it('never speaks technical text, user prompts, tool input or tool output', () => {
    const p = new TranscriptParser(SESSION, { speech: true });
    const sigs = feedAll(p, [
      [userPrompt('Please fix the bug, my password is hunter2')],
      [assistant([text('Running `./gradlew test` now')])],
      [assistant([text('```diff\n- old\n+ new\n```')])],
      [assistant([text('Saw a NullPointerException in Foo.kt')])],
      [assistant([{ type: 'tool_use', id: 't1', name: 'Bash', input: { command: 'echo Tests are passing nicely' } }])],
      [{ ...main, type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: 'Tests are passing nicely' }] } }],
      [assistant([spawn('toolu_T', 'tester')])],
    ]);
    expect(says(sigs)).toEqual([]);
    expect(JSON.stringify(sigs)).not.toMatch(/hunter2|gradlew|NullPointer|PRIVATE|sk-abc|passing nicely/);
  });

  it('survives malformed lines and odd content', () => {
    const p = new TranscriptParser(SESSION, { speech: true });
    expect(p.feed('{not json')).toEqual([]);
    expect(p.feed('')).toEqual([]);
    expect(says(feedAll(p, [[assistant([null as unknown as object, { type: 'text' }, { type: 'text', text: 42 }])]]))).toEqual([]);
  });

  it('record/replay output stays free of speech text', () => {
    const lines = [assistant([text('Writing the settings migration now.'), { type: 'tool_use', id: 'e1', name: 'Edit', input: {} }])];
    const rec = parseRecording(lines.map((l) => JSON.stringify(l)).join('\n'));
    expect(toOtlpRecording(rec)).not.toMatch(/settings migration/);
  });
});

describe('hub speech', () => {
  let out: ServerMessage[];
  let hub: Hub;
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(T) });
    out = [];
    hub = new Hub((m) => out.push(m));
  });
  afterEach(() => {
    hub.stop();
    vi.useRealTimers();
  });

  const say = (agentId: string, t: string, sessionId = SESSION): Signal => ({ kind: 'say', sessionId, agentId, text: t, ts: T });
  const agentSig = (id: string): Signal => ({ kind: 'agent', sessionId: SESSION, ts: T, agent: { id, parentId: SESSION, name: 'dev', kind: 'developer', state: 'working', startedAt: T } });

  it('broadcasts speech for known agents of the shown session', () => {
    hub.ingest([agentSig('toolu_D'), say('toolu_D', 'Fixing the crash.'), say(SESSION, 'Waiting for the tester.')]);
    expect(out.filter((m) => m.kind === 'say')).toEqual([
      { kind: 'say', agentId: 'toolu_D', text: 'Fixing the crash.', ts: T },
      { kind: 'say', agentId: SESSION, text: 'Waiting for the tester.', ts: T },
    ]);
  });

  it('drops speech for unknown agents and keeps it out of snapshots', () => {
    hub.ingest([say(SESSION, 'Hello there team.'), say('ghost', 'Who am I really.')]);
    expect(out.filter((m) => m.kind === 'say').map((m) => (m as { agentId: string }).agentId)).toEqual([SESSION]);
    expect(JSON.stringify(hub.snapshot())).not.toMatch(/Hello there/);
  });

  it('does not replay speech from history on adopt', () => {
    hub.adopt(SESSION, T, [say(SESSION, 'An old note from before.')]);
    expect(out.some((m) => m.kind === 'say')).toBe(false);
  });
});

// Log lines end to end: transcript line -> parser 'log' signal -> hub 'log'
// message. Synthetic fixtures only; no real transcript content.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Hub } from '../src/daemon/hub.js';
import type { Signal } from '../src/shared/events.js';
import type { ServerMessage } from '../src/shared/protocol.js';
import { parseRecording, toOtlpRecording } from '../src/shared/replay.js';
import { logTarget, tildePath, TranscriptParser } from '../src/shared/transcript.js';

const SESSION = 'sess-1';
const T = '2026-12-03T10:00:00.000Z';
const HOME = '/Users/someone';
const main = { sessionId: SESSION, timestamp: T };
const sub = (agentId: string) => ({ sessionId: SESSION, timestamp: T, isSidechain: true, agentId });
const assistant = (content: object[], base: object = main) => ({ ...base, type: 'assistant', message: { role: 'assistant', stop_reason: 'tool_use', content } });
const use = (id: string, name: string, input: object) => ({ type: 'tool_use', id, name, input });
const result = (id: string, is_error: boolean, base: object = main) => ({
  ...base, type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, is_error, content: 'SECRET OUTPUT hunter2' }] },
});
const logs = (sigs: Signal[]) => sigs.flatMap((s) => (s.kind === 'log' ? [{ agentId: s.agentId, text: s.text, ...(s.failed ? { failed: true } : {}) }] : []));
const live = () => new TranscriptParser(SESSION, { speech: true, log: true, home: HOME });
const feedAll = (p: TranscriptParser, lines: [object, string?][]) => lines.flatMap(([l, file]) => p.feed(l as Record<string, unknown>, file));

describe('logTarget per tool', () => {
  it.each([
    ['Bash', { command: '\n  npm test --silent\nrm -rf later' }, 'npm test --silent'],
    ['Bash', { command: 'x'.repeat(300) }, 'x'.repeat(120)],
    ['Read', { file_path: `${HOME}/Projects/app/src/A.kt` }, '~/Projects/app/src/A.kt'],
    ['Edit', { file_path: '/Users/other/x.ts', old_string: 'PRIVATE' }, '~/x.ts'],
    ['Write', { file_path: '/etc/hosts', content: 'PRIVATE' }, '/etc/hosts'],
    ['NotebookEdit', { notebook_path: `${HOME}/n.ipynb`, new_source: 'PRIVATE' }, '~/n.ipynb'],
    ['Grep', { pattern: 'TODO\\(', path: '/somewhere' }, 'TODO\\('],
    ['Glob', { pattern: '**/*.ts' }, '**/*.ts'],
    ['Agent', { description: 'Run  developer', prompt: 'PRIVATE PROMPT' }, 'Run developer'],
    ['Task', { description: 'Explore code', prompt: 'PRIVATE PROMPT' }, 'Explore code'],
    ['WebFetch', { url: 'https://docs.example.com/a/b?q=PRIVATE', prompt: 'PRIVATE' }, 'docs.example.com'],
    ['WebFetch', { url: 'not a url' }, ''],
    ['TodoWrite', { todos: [{ content: 'PRIVATE' }] }, ''],
    ['mcp__x__y', { anything: 'PRIVATE' }, ''],
  ])('%s', (tool, input, out) => expect(logTarget(tool, input as Record<string, unknown>, HOME)).toBe(out));

  it('shows the home folder as ~', () => {
    expect(tildePath(`${HOME}/a`, HOME)).toBe('~/a');
    expect(tildePath(HOME, HOME)).toBe('~');
    expect(tildePath(`${HOME}x/a`, HOME)).toBe('~/a'); // another user folder, still hidden
    expect(tildePath('/home/u/a')).toBe('~/a');
    expect(tildePath('/opt/a')).toBe('/opt/a');
  });
});

describe('parser log', () => {
  it('is off by default, so recordings never carry log lines', () => {
    const p = new TranscriptParser(SESSION);
    expect(logs(feedAll(p, [[assistant([use('b1', 'Bash', { command: 'npm test' })])], [result('b1', true)]]))).toEqual([]);
  });

  it('logs every tool start of every agent, failures and notes, masked', () => {
    const p = live();
    p.hint({ agentId: 'dev1', toolUseId: 'toolu_D', description: 'Run developer', agentType: 'developer' });
    const sigs = feedAll(p, [
      [assistant([{ type: 'text', text: 'Handing the task to the developer.' }, use('toolu_D', 'Agent', { description: 'Run developer', subagent_type: 'developer', prompt: 'PRIVATE PROMPT' })])],
      [assistant([use('b1', 'Bash', { command: 'API_TOKEN=abc123 ./deploy.sh' })], sub('dev1')), 'dev1'],
      [result('b1', true, sub('dev1')), 'dev1'],
      [assistant([use('r1', 'Read', { file_path: `${HOME}/p/A.kt` }), use('t1', 'TodoWrite', { todos: [] })], sub('dev1')), 'dev1'],
      [result('r1', false, sub('dev1')), 'dev1'],
      [assistant([use('b2', 'Bash', { command: 'ghp_abcdefghijklmnopqrstuvwxyz0123456789' })])],
    ]);
    expect(logs(sigs)).toEqual([
      { agentId: SESSION, text: 'Handing the task to the developer.' },
      { agentId: SESSION, text: 'Agent Run developer' },
      { agentId: 'toolu_D', text: 'Bash API_TOKEN=*** ./deploy.sh' },
      { agentId: 'toolu_D', text: 'Bash failed', failed: true },
      { agentId: 'toolu_D', text: 'Read ~/p/A.kt' },
      { agentId: 'toolu_D', text: 'TodoWrite' },
      { agentId: SESSION, text: 'Bash ***' },
    ]);
    expect(JSON.stringify(sigs)).not.toMatch(/PRIVATE|hunter2|SECRET OUTPUT|abc123|ghp_/);
  });

  it('never reads user prompts', () => {
    const p = live();
    const sigs = feedAll(p, [[{ ...main, type: 'user', message: { role: 'user', content: 'Please run the deploy for me now.' } }]]);
    expect(logs(sigs)).toEqual([]);
  });

  it('logs a failed spawn under the spawner', () => {
    const p = live();
    const sigs = feedAll(p, [[assistant([use('toolu_X', 'Agent', { description: 'Run tester', subagent_type: 'tester' })])], [result('toolu_X', true)]]);
    expect(logs(sigs).at(-1)).toEqual({ agentId: SESSION, text: 'Agent failed', failed: true });
  });

  it('masks subagent names from the spawn description', () => {
    const p = live();
    const sigs = feedAll(p, [[assistant([use('toolu_Y', 'Agent', { description: 'Use sk-abcdef123 now', subagent_type: 'x' })])]]);
    const agent = sigs.find((s) => s.kind === 'agent' && s.agent.id === 'toolu_Y');
    expect(agent && agent.kind === 'agent' && agent.agent.name).toBe('Use *** now');
  });

  it('record/replay output stays free of log text', () => {
    const lines = [assistant([use('b1', 'Bash', { command: 'npm run very-unique-script' })])];
    const rec = parseRecording(lines.map((l) => JSON.stringify(l)).join('\n'));
    expect(toOtlpRecording(rec)).not.toMatch(/very-unique-script/);
  });
});

describe('hub log', () => {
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

  const log = (agentId: string, text: string, extra: object = {}, sessionId = SESSION): Signal => ({ kind: 'log', sessionId, agentId, text, ts: T, ...extra });
  const agentSig = (id: string): Signal => ({ kind: 'agent', sessionId: SESSION, ts: T, agent: { id, parentId: SESSION, name: 'dev', kind: 'developer', state: 'working', startedAt: T } });

  it('broadcasts log lines for known agents of the shown session', () => {
    hub.ingest([agentSig('toolu_D'), log('toolu_D', 'Bash npm test', { tool: 'Bash' }), log('toolu_D', 'Bash failed', { tool: 'Bash', failed: true }), log(SESSION, 'Waiting for the tester.')]);
    expect(out.filter((m) => m.kind === 'log')).toEqual([
      { kind: 'log', agentId: 'toolu_D', text: 'Bash npm test', tool: 'Bash', ts: T },
      { kind: 'log', agentId: 'toolu_D', text: 'Bash failed', tool: 'Bash', failed: true, ts: T },
      { kind: 'log', agentId: SESSION, text: 'Waiting for the tester.', ts: T },
    ]);
  });

  it('drops lines of unknown agents and keeps lines out of snapshots', () => {
    hub.ingest([log(SESSION, 'Read ~/a.kt'), log('ghost', 'Bash ls')]);
    expect(out.filter((m) => m.kind === 'log').map((m) => (m as { text: string }).text)).toEqual(['Read ~/a.kt']);
    expect(JSON.stringify(hub.snapshot())).not.toMatch(/a\.kt/);
    expect(JSON.stringify(out.filter((m) => m.kind === 'session'))).not.toMatch(/a\.kt/);
  });

  it('does not replay log lines from history on adopt', () => {
    hub.adopt(SESSION, T, [log(SESSION, 'Bash old command')]);
    expect(out.some((m) => m.kind === 'log')).toBe(false);
  });
});

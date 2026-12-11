// Web side of the log panel and bubble timing: pure helpers only.
import { describe, expect, it } from 'vitest';
import { bubbleOpacity, SAY_FADE_SECS, SAY_SECS } from '../web/src/office/fx';
import {
  atBottom, clampLogHeight, clockOf, heightFromDrag, loadLogHeight, LOG_DEFAULT, LOG_MAX, LOG_MIN, MAX_LOG_LINES, pushLine, roleOf, saveLogHeight, toLogLine, type LogLine,
} from '../web/src/office/log';
import { OfficeModel } from '../web/src/office/model';

const T = '2026-12-03T10:00:00.000Z';
const line = (n: number): LogLine => ({ id: n, time: '00:00:00', role: 'PM', text: `line ${n}`, failed: false });

describe('log lines', () => {
  it('keeps only the newest 200 lines', () => {
    let lines: LogLine[] = [];
    for (let i = 0; i < 250; i++) lines = pushLine(lines, line(i));
    expect(MAX_LOG_LINES).toBe(200);
    expect(lines).toHaveLength(200);
    expect(lines[0].text).toBe('line 50');
    expect(lines.at(-1)!.text).toBe('line 249');
  });

  it('formats local time as HH:MM:SS', () => {
    const d = new Date(2026, 11, 3, 9, 5, 7);
    expect(clockOf(d.toISOString())).toBe('09:05:07');
    expect(clockOf('nope')).toBe('--:--:--');
  });

  it('uses the office role tags, else the agent name', () => {
    const model = new OfficeModel({ setCounts() {} });
    model.handle({ kind: 'session', sessionId: 'S', startedAt: T, source: 'live', rate: 1, counts: { research: 0, code: 0, bug: 0 }, activities: [], agents: [
      { id: 'S', parentId: null, name: 'Orchestrator', state: 'working', startedAt: T },
      { id: 'd', parentId: 'S', name: 'Run developer', kind: 'developer', state: 'working', startedAt: T },
      { id: 'e', parentId: 'S', name: 'Explore the code base', kind: 'Explore', state: 'working', startedAt: T },
    ] });
    expect(roleOf('S', model)).toBe('PM');
    expect(roleOf('d', model)).toBe('DEV');
    expect(roleOf('e', model)).toBe('Explore the code');
    expect(roleOf('gone', model)).toBe('AGENT');
    const l = toLogLine({ kind: 'log', agentId: 'd', text: 'Bash failed', failed: true, ts: T }, model);
    expect(l).toMatchObject({ role: 'DEV', text: 'Bash failed', failed: true });
  });
});

describe('log panel height', () => {
  it('stays between 12% and 70%, default 28%', () => {
    expect([LOG_MIN, LOG_MAX, LOG_DEFAULT]).toEqual([12, 70, 28]);
    expect(clampLogHeight(5)).toBe(12);
    expect(clampLogHeight(90)).toBe(70);
    expect(clampLogHeight(NaN)).toBe(28);
  });

  it('follows the dragged top edge', () => {
    expect(heightFromDrag(900, 600, 1000)).toBe(30);
    expect(heightFromDrag(900, 0, 1000)).toBe(70);
    expect(heightFromDrag(900, 899, 1000)).toBe(12);
  });

  it('remembers the height, and works without storage', () => {
    const mem = new Map<string, string>();
    const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    expect(loadLogHeight(store)).toBe(28);
    saveLogHeight(store, 41.26);
    expect(loadLogHeight(store)).toBe(41.3);
    const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    expect(loadLogHeight(broken)).toBe(28);
    expect(() => saveLogHeight(broken, 30)).not.toThrow();
    expect(loadLogHeight(undefined)).toBe(28);
    mem.set('agent-team.logHeight', 'junk');
    expect(loadLogHeight(store)).toBe(28);
  });

  it('knows when the reader is at the newest line', () => {
    expect(atBottom(600, 400, 1000)).toBe(true);
    expect(atBottom(500, 400, 1000)).toBe(false);
  });
});

describe('speech bubble timing', () => {
  it('lives 20 s and fades over its last 2 s', () => {
    expect(SAY_SECS).toBe(20);
    expect(SAY_FADE_SECS).toBe(2);
    const life = SAY_SECS * 1000;
    expect(bubbleOpacity(0, life)).toBe(1);
    expect(bubbleOpacity(17_999, life)).toBe(1);
    expect(bubbleOpacity(19_000, life)).toBeCloseTo(0.5);
    expect(bubbleOpacity(20_000, life)).toBe(0);
  });

  it('a short bubble fades over its whole life', () => {
    expect(bubbleOpacity(1000, 2000)).toBeCloseTo(0.5);
  });
});

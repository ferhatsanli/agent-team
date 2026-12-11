// Web side of the tasks board: grouping and the remembered collapse.
import { describe, expect, it } from 'vitest';
import type { TaskInfo } from '../src/shared/protocol';
import { groupTasks, loadCollapsed, MAX_DONE, saveCollapsed } from '../web/src/office/tasks';

const task = (number: string, status: string, extra: Partial<TaskInfo> = {}): TaskInfo => ({
  project: 'agent-team-dev', number, summary: `task ${number}`, status, running: false, branch: `feat/${number}`, ...extra,
});

describe('groupTasks', () => {
  it('Şimdi: the running task first, then IN_PROGRESS', () => {
    const b = groupTasks([task('0003', 'IN_PROGRESS'), task('0004', 'NEW', { running: true, project: 'ComAppAV' })]);
    expect(b.now.map((l) => [l.label, l.running])).toEqual([['ComAppAV 0004', true], ['agent-team-dev 0003', false]]);
    // The running task is not listed again under Bekleyen.
    expect(b.waiting).toEqual([]);
  });

  it('Bekleyen: NEW, then WAITING_CEO and BLOCKED with a Turkish note', () => {
    const b = groupTasks([task('0007', 'BLOCKED'), task('0006', 'WAITING_CEO'), task('0009', 'NEW'), task('0008', 'NEW')]);
    expect(b.waiting.map((l) => [l.label, l.note])).toEqual([
      ['agent-team-dev 0008', undefined],
      ['agent-team-dev 0009', undefined],
      ['agent-team-dev 0006', 'seni bekliyor'],
      ['agent-team-dev 0007', 'takıldı'],
    ]);
  });

  it('Biten: the last 5 DONE, newest number first', () => {
    const done = ['0001', '0002', '0003', '0004', '0005', '0006', '0010'].map((n) => task(n, 'DONE'));
    const b = groupTasks(done);
    expect(b.done).toHaveLength(MAX_DONE);
    expect(b.done.map((l) => l.label.split(' ')[1])).toEqual(['0010', '0006', '0005', '0004', '0003']);
    expect(b.done[0]).toMatchObject({ summary: 'task 0010', running: false });
  });

  it('an empty list gives three empty groups', () => {
    expect(groupTasks([])).toEqual({ now: [], waiting: [], done: [] });
  });
});

describe('collapsed board', () => {
  it('is remembered, and survives missing or broken storage', () => {
    const data = new Map<string, string>();
    const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    expect(loadCollapsed(store)).toBe(false);
    saveCollapsed(store, true);
    expect(loadCollapsed(store)).toBe(true);
    saveCollapsed(store, false);
    expect(loadCollapsed(store)).toBe(false);
    const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    expect(loadCollapsed(broken)).toBe(false);
    expect(() => saveCollapsed(broken, true)).not.toThrow();
    expect(loadCollapsed(undefined)).toBe(false);
  });
});

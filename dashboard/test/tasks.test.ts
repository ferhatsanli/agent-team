import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { parseRunning, parseTaskLines, readTasks, summarize, TaskPoller, type TasksMessage } from '../src/daemon/tasks.js';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-vis-tasks-'));
const proj = path.join(tmp, 'projects', 'agent-team-dev');
const bin = path.join(tmp, 'bin');

const git = (...args: string[]) =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', '-C', proj, ...args], { stdio: 'pipe' });

/** Commit `files` on an orphan-free branch and point origin/<branch> at it, like a fetch would. */
function branch(name: string, files: Record<string, string>) {
  git('checkout', '-q', '-B', name, 'base');
  for (const [f, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(proj, f)), { recursive: true });
    fs.writeFileSync(path.join(proj, f), text);
  }
  git('add', '-A');
  git('commit', '-q', '-m', name);
  git('update-ref', `refs/remotes/origin/${name}`, 'HEAD');
}

/** A fake watch.sh answering tasks/projects/status from fixed text. */
function fakeWatch(name: string, out: { tasks: string; projects: string; status: string }): string {
  const file = path.join(bin, name);
  fs.writeFileSync(
    file,
    `#!/bin/bash\ncase "$1" in\n tasks) printf '%s' '${out.tasks}' ;;\n projects) printf '%s' '${out.projects}' ;;\n status) printf '%s' '${out.status}' ;;\n *) exit 2 ;;\nesac\n`,
  );
  fs.chmodSync(file, 0o755);
  return file;
}

beforeAll(() => {
  fs.mkdirSync(proj, { recursive: true });
  fs.mkdirSync(bin, { recursive: true });
  git('init', '-q');
  fs.writeFileSync(path.join(proj, 'README.md'), 'x\n');
  git('add', '-A');
  git('commit', '-q', '-m', 'base');
  git('branch', 'base');
  branch('feat/board', {
    '.ai/tasks/0002-board.md': '# 0002: Dashboard tasks board, log divider, no vanishing during builds\nStatus: IN_PROGRESS\nShort: Tasks board and log line\nBranch: feat/board\nGoal: secret plans the board must never show\n',
  });
  branch('feat/old', {
    '.ai/tasks/0001-old.md': '# 0001: Dashboard log panel and longer speech bubbles\nStatus: DONE\nBranch: feat/old\n',
  });
});
afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

describe('parsing', () => {
  it('reads watch.sh tasks lines, skipping blank and short ones', () => {
    expect(parseTaskLines('p .ai/tasks/0001-a.md feat/a DONE\n\nbad line\np .ai/tasks/0002-b.md feat/b\n')).toEqual([
      { project: 'p', file: '.ai/tasks/0001-a.md', branch: 'feat/a', status: 'DONE' },
      { project: 'p', file: '.ai/tasks/0002-b.md', branch: 'feat/b', status: '' },
    ]);
  });

  it('reads the running task from watch.sh status', () => {
    expect(parseRunning('active\nrunning: /Users/me/Projects/agent-team-dev 0002-board \nprojects (x):\n')).toEqual({ project: 'agent-team-dev', task: '0002-board' });
    expect(parseRunning('active\nrunning: none\n')).toBeUndefined();
    expect(parseRunning('')).toBeUndefined();
  });

  it('summary: the Short line if there is one, else the first 5 words of the title', () => {
    expect(summarize('# 0002: Dashboard tasks board, log divider\nShort: Tasks board and log line\n', 'x')).toEqual({ number: '0002', summary: 'Tasks board and log line' });
    expect(summarize('# 0001: Dashboard log panel and longer speech bubbles\nStatus: DONE\n', 'x')).toEqual({ number: '0001', summary: 'Dashboard log panel and longer' });
    expect(summarize('# 0003: Fix\tthe\u0007  watcher\n', 'x').summary).toBe('Fix the watcher');
    expect(summarize('Status: NEW\n', '.ai/tasks/0007-move-the-probes.md')).toEqual({ number: '0007', summary: 'move the probes' });
  });

  it('masks anything that looks like a secret in a summary', () => {
    expect(summarize('# 0004: x\nShort: rotate token=abc123 now\n', 'x').summary).toBe('rotate token=*** now');
  });
});

describe('readTasks (fake watch.sh, fake repo)', () => {
  it('reads number, summary, status, branch and the running flag; nothing else', async () => {
    const watch = fakeWatch('ok.sh', {
      tasks: 'agent-team-dev .ai/tasks/0001-old.md feat/old DONE\nagent-team-dev .ai/tasks/0002-board.md feat/board IN_PROGRESS\nunknown-proj .ai/tasks/0009-x.md feat/x NEW\n',
      projects: `${proj}\n`,
      status: `active\nrunning: ${proj} 0002-board \n`,
    });
    const msg = await readTasks(watch);
    expect(msg).toEqual({
      kind: 'tasks',
      ok: true,
      tasks: [
        { project: 'agent-team-dev', number: '0001', summary: 'Dashboard log panel and longer', status: 'DONE', running: false, branch: 'feat/old' },
        { project: 'agent-team-dev', number: '0002', summary: 'Tasks board and log line', status: 'IN_PROGRESS', running: true, branch: 'feat/board' },
      ],
    });
    expect(JSON.stringify(msg)).not.toContain('secret plans');
  });

  it('skips a task git cannot show, keeps the rest', async () => {
    const watch = fakeWatch('gone.sh', {
      tasks: 'agent-team-dev .ai/tasks/0001-old.md feat/old DONE\nagent-team-dev .ai/tasks/0005-gone.md feat/gone NEW\n',
      projects: `${proj}\n`,
      status: 'running: none\n',
    });
    const msg = await readTasks(watch);
    expect(msg.ok).toBe(true);
    expect(msg.tasks.map((t) => t.number)).toEqual(['0001']);
  });

  it('no task info when watch.sh is missing or git cannot read any task', async () => {
    expect(await readTasks(path.join(bin, 'missing.sh'))).toEqual({ kind: 'tasks', ok: false, tasks: [] });
    const watch = fakeWatch('nogit.sh', {
      tasks: 'agent-team-dev .ai/tasks/0005-gone.md feat/gone NEW\n',
      projects: `${proj}\n`,
      status: 'running: none\n',
    });
    expect(await readTasks(watch)).toEqual({ kind: 'tasks', ok: false, tasks: [] });
  });

  it('an empty task list is fine (ok, nothing to show)', async () => {
    const watch = fakeWatch('empty.sh', { tasks: '', projects: `${proj}\n`, status: 'running: none\n' });
    expect(await readTasks(watch)).toEqual({ kind: 'tasks', ok: true, tasks: [] });
  });
});

describe('TaskPoller', () => {
  afterEach(() => vi.useRealTimers());
  const msg: TasksMessage = { kind: 'tasks', ok: true, tasks: [] };

  it('polls every 30 s, and every 60 s once a pass takes over 5 s', async () => {
    vi.useFakeTimers();
    let clock = 0;
    let passMs = 100;
    const read = vi.fn(async () => {
      clock += passMs;
      return msg;
    });
    const got: TasksMessage[] = [];
    const poller = new TaskPoller((m) => got.push(m), { read, now: () => clock });
    poller.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(read).toHaveBeenCalledTimes(1);
    expect(got).toEqual([msg]);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(read).toHaveBeenCalledTimes(2);

    passMs = 6000;
    await vi.advanceTimersByTimeAsync(30_000);
    expect(read).toHaveBeenCalledTimes(3);
    expect(poller.slow).toBe(true);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(read).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(read).toHaveBeenCalledTimes(4);
    poller.stop();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(read).toHaveBeenCalledTimes(4);
  });

  it('a pass that throws reports no task info', async () => {
    const got: TasksMessage[] = [];
    const poller = new TaskPoller((m) => got.push(m), { read: async () => { throw new Error('x'); } });
    poller.start();
    await vi.waitFor(() => expect(got).toEqual([{ kind: 'tasks', ok: false, tasks: [] }]));
    poller.stop();
  });
});

// Agent team tasks for the dashboard's tasks board. Read-only: asks the
// watcher (`watch.sh tasks | projects | status`) and reads each task file from
// its branch on origin with `git show`. It never fetches (the watcher does,
// every minute). Only the task number, a 3 to 5 word summary, the status and
// the branch leave this module; nothing else from a task file does.
import { execFile } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import type { ServerMessage, TaskInfo } from '../shared/protocol.js';
import { maskSecrets } from '../shared/mask.js';

export type TasksMessage = Extract<ServerMessage, { kind: 'tasks' }>;

export const DEFAULT_WATCH_SH = path.join(os.homedir(), '.claude', 'agent-team', 'bin', 'watch.sh');
export const TASKS_INTERVAL_MS = 30_000;
/** A pass slower than this means a slow Mac: poll at SLOW_INTERVAL_MS instead. */
export const SLOW_PASS_MS = 5_000;
export const SLOW_INTERVAL_MS = 60_000;
const EXEC_TIMEOUT_MS = 20_000;
const MAX_WORDS = 5;
const MAX_SUMMARY = 80;

export interface TaskLine {
  project: string;
  file: string;
  branch: string;
  status: string;
}

/** `watch.sh tasks` output: `<project> <task file> <branch> <status>` per line. */
export function parseTaskLines(out: string): TaskLine[] {
  const lines: TaskLine[] = [];
  for (const raw of out.split('\n')) {
    const [project, file, branch, status = ''] = raw.trim().split(/\s+/);
    if (!project || !file || !branch) continue;
    lines.push({ project, file, branch, status });
  }
  return lines;
}

/** `watch.sh status`: the `running: <dir> <task>` line, or undefined for none. */
export function parseRunning(out: string): { project: string; task: string } | undefined {
  const m = /^running:\s*(.+?)\s*$/m.exec(out);
  if (!m || m[1] === 'none') return undefined;
  const at = m[1].lastIndexOf(' ');
  if (at < 0) return undefined;
  return { project: path.basename(m[1].slice(0, at).trim()), task: m[1].slice(at + 1) };
}

/** Folder name -> folder, from `watch.sh projects`. */
export function parseProjects(out: string): Map<string, string> {
  const dirs = new Map<string, string>();
  for (const raw of out.split('\n')) {
    const dir = raw.trim();
    if (dir) dirs.set(path.basename(dir), dir);
  }
  return dirs;
}

const clean = (s: string) => s.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
const words = (s: string, n: number) => s.split(' ').filter(Boolean).slice(0, n).join(' ');

/**
 * Number and summary of a task file: `Short:` if present, else the first 5
 * words of the `# NNNN: <title>` heading. Nothing else is read.
 */
export function summarize(content: string, file: string): { number: string; summary: string } {
  const head = /^#\s*(\d+)\s*:\s*(.*)$/m.exec(content);
  const short = /^Short:[ \t]*(.*)$/m.exec(content);
  const number = head?.[1] ?? /^(\d+)/.exec(path.basename(file))?.[1] ?? '';
  const title = clean(head?.[2] ?? path.basename(file, '.md').replace(/^\d+-?/, '').replace(/-/g, ' '));
  const fromShort = short ? clean(short[1]) : '';
  const summary = fromShort ? words(fromShort, MAX_WORDS + 3) : words(title, MAX_WORDS);
  return { number, summary: maskSecrets(summary).slice(0, MAX_SUMMARY) };
}

type Run = (cmd: string, args: string[]) => Promise<string>;

const run: Run = (cmd, args) =>
  new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout: EXEC_TIMEOUT_MS, maxBuffer: 4 * 1024 * 1024, encoding: 'utf8' }, (err, stdout) => (err ? reject(err) : resolve(stdout)));
  });

/**
 * One pass. Lines whose project folder is not in `watch.sh projects` are
 * skipped, and so is a task whose file git cannot show. `ok` is false when the
 * watcher cannot be run, or when there were tasks and none could be read.
 */
export async function readTasks(watchSh = DEFAULT_WATCH_SH, exec: Run = run): Promise<TasksMessage> {
  const none: TasksMessage = { kind: 'tasks', ok: false, tasks: [] };
  let lines: TaskLine[], dirs: Map<string, string>, running: ReturnType<typeof parseRunning>;
  try {
    lines = parseTaskLines(await exec(watchSh, ['tasks']));
    dirs = parseProjects(await exec(watchSh, ['projects']));
    running = parseRunning(await exec(watchSh, ['status']));
  } catch {
    return none;
  }
  const known = lines.filter((l) => dirs.has(l.project));
  const read = await Promise.all(
    known.map(async (l): Promise<TaskInfo | undefined> => {
      try {
        const content = await exec('git', ['-C', dirs.get(l.project)!, 'show', `origin/${l.branch}:${l.file}`]);
        const { number, summary } = summarize(content, l.file);
        const isRunning = running?.project === l.project && running.task === path.basename(l.file, '.md');
        return { project: l.project, number, summary, status: l.status, running: isRunning, branch: l.branch };
      } catch {
        return undefined;
      }
    }),
  );
  const tasks = read.filter((t): t is TaskInfo => t !== undefined);
  if (known.length && !tasks.length) return none;
  return { kind: 'tasks', ok: true, tasks };
}

/**
 * Polls `readTasks` every 30 s (60 s when a pass takes over 5 s) and hands
 * each result on; passes never overlap.
 */
export class TaskPoller {
  private timer: NodeJS.Timeout | undefined;
  private stopped = false;

  constructor(
    private readonly onTasks: (msg: TasksMessage) => void,
    private readonly opts: { watchSh?: string; read?: typeof readTasks; now?: () => number } = {},
  ) {}

  /** Last pass took longer than SLOW_PASS_MS. */
  slow = false;

  start(): void {
    void this.pass();
  }

  stop(): void {
    this.stopped = true;
    clearTimeout(this.timer);
  }

  private async pass(): Promise<void> {
    const now = this.opts.now ?? Date.now;
    const t0 = now();
    let msg: TasksMessage;
    try {
      msg = await (this.opts.read ?? readTasks)(this.opts.watchSh);
    } catch {
      msg = { kind: 'tasks', ok: false, tasks: [] };
    }
    if (this.stopped) return;
    this.slow = now() - t0 > SLOW_PASS_MS;
    this.onTasks(msg);
    this.timer = setTimeout(() => void this.pass(), this.slow ? SLOW_INTERVAL_MS : TASKS_INTERVAL_MS);
    this.timer.unref?.();
  }
}

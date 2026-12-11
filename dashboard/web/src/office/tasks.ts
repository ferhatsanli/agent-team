// Tasks board helpers: group the daemon's 'tasks' snapshot for display and
// remember whether the board is collapsed.
import type { TaskInfo } from '../../../src/shared/protocol';

export const MAX_DONE = 5;
const STORE_KEY = 'agent-team.tasksCollapsed';

export interface BoardLine {
  key: string;
  /** `<project> NNNN`. */
  label: string;
  summary: string;
  running: boolean;
  /** Small Turkish note: "seni bekliyor" (WAITING_CEO) or "takıldı" (BLOCKED). */
  note?: string;
}

export interface Board {
  now: BoardLine[];
  waiting: BoardLine[];
  done: BoardLine[];
}

const line = (t: TaskInfo, note?: string): BoardLine => ({
  key: `${t.project}/${t.number}/${t.branch}`,
  label: `${t.project} ${t.number}`,
  summary: t.summary,
  running: t.running,
  ...(note ? { note } : {}),
});

const byNumber = (a: TaskInfo, b: TaskInfo) => a.number.localeCompare(b.number, undefined, { numeric: true }) || a.project.localeCompare(b.project);

/**
 * Şimdi: the running task first, then IN_PROGRESS. Bekleyen: NEW, then
 * WAITING_CEO and BLOCKED. Biten: the last 5 DONE, newest number first.
 */
export function groupTasks(tasks: readonly TaskInfo[]): Board {
  const now = tasks.filter((t) => t.running || t.status === 'IN_PROGRESS').sort((a, b) => Number(b.running) - Number(a.running) || byNumber(a, b));
  const rest = tasks.filter((t) => !t.running);
  const of = (s: string) => rest.filter((t) => t.status === s).sort(byNumber);
  return {
    now: now.map((t) => line(t)),
    waiting: [...of('NEW').map((t) => line(t)), ...of('WAITING_CEO').map((t) => line(t, 'seni bekliyor')), ...of('BLOCKED').map((t) => line(t, 'takıldı'))],
    done: of('DONE').reverse().slice(0, MAX_DONE).map((t) => line(t)),
  };
}

type Store = Pick<Storage, 'getItem' | 'setItem'> | undefined;

export function loadCollapsed(store: Store): boolean {
  try {
    return store?.getItem(STORE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveCollapsed(store: Store, collapsed: boolean): void {
  try {
    store?.setItem(STORE_KEY, collapsed ? '1' : '0');
  } catch {
    // No storage: the choice just isn't remembered.
  }
}

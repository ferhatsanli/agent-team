// Log panel helpers: turn 'log' messages into display lines, keep the last
// MAX_LOG_LINES in memory (never stored), and the panel's height rules.
import type { ServerMessage } from '../../../src/shared/protocol';
import { roleTag, type OfficeModel } from './model';

export const MAX_LOG_LINES = 200;
/** Panel height, in percent of the window height. */
export const LOG_MIN = 12;
export const LOG_MAX = 70;
export const LOG_DEFAULT = 28;
const STORE_KEY = 'agent-team.logHeight';
const MAX_ROLE = 16;

export interface LogLine {
  id: number;
  time: string;
  role: string;
  text: string;
  failed: boolean;
}

/** Local wall time as HH:MM:SS; "--:--:--" for a bad timestamp. */
export function clockOf(ts: string): string {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '--:--:--';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/** The tag the office shows over the agent (PM, DEV, TEST, BOSS), else its name. */
export function roleOf(agentId: string, model: Pick<OfficeModel, 'agents' | 'teamSeen'>): string {
  const a = model.agents.get(agentId);
  if (!a) return 'AGENT';
  return roleTag(a, model) ?? (a.name.slice(0, MAX_ROLE) || 'AGENT');
}

let nextId = 1;

export function toLogLine(msg: Extract<ServerMessage, { kind: 'log' }>, model: Pick<OfficeModel, 'agents' | 'teamSeen'>): LogLine {
  return { id: nextId++, time: clockOf(msg.ts), role: roleOf(msg.agentId, model), text: msg.text, failed: msg.failed === true };
}

/** A new array with `line` appended, keeping the newest `max`. */
export function pushLine(lines: readonly LogLine[], line: LogLine, max = MAX_LOG_LINES): LogLine[] {
  const next = [...lines, line];
  return next.length > max ? next.slice(next.length - max) : next;
}

export function clampLogHeight(pct: number): number {
  if (!Number.isFinite(pct)) return LOG_DEFAULT;
  return Math.min(LOG_MAX, Math.max(LOG_MIN, pct));
}

/** Height (percent) when the top edge is dragged to `pointerY`, the panel's bottom staying at `bottomY`. */
export function heightFromDrag(bottomY: number, pointerY: number, windowHeight: number): number {
  if (windowHeight <= 0) return LOG_DEFAULT;
  return clampLogHeight(((bottomY - pointerY) / windowHeight) * 100);
}

/** True when the panel is scrolled to (or within a few px of) the newest line. */
export function atBottom(scrollTop: number, clientHeight: number, scrollHeight: number): boolean {
  return scrollTop + clientHeight >= scrollHeight - 4;
}

type Store = Pick<Storage, 'getItem' | 'setItem'> | undefined;

/** The remembered height; the default if storage is missing, blocked or holds junk. */
export function loadLogHeight(store: Store): number {
  try {
    const raw = store?.getItem(STORE_KEY);
    return raw == null ? LOG_DEFAULT : clampLogHeight(Number(raw));
  } catch {
    return LOG_DEFAULT;
  }
}

export function saveLogHeight(store: Store, pct: number): void {
  try {
    store?.setItem(STORE_KEY, String(Math.round(clampLogHeight(pct) * 10) / 10));
  } catch {
    // No storage (private mode, blocked): the height just isn't remembered.
  }
}

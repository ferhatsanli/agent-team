// Frame pacing: the office redraws at a low, configurable rate instead of the
// display's 60-120 Hz, and slower still when nobody is working.
//   ?fps=<n>      frames per second while agents work (default 12, 1-60)
//   ?idleFps=<n>  frames per second when nobody is working (default 4, 1-60)
// Browsers already stop requestAnimationFrame in hidden tabs, so a hidden
// dashboard does not draw at all.
import type { OfficeModel } from './model';

const read = (name: string, fallback: number) => {
  const n = Number(new URLSearchParams(location.search).get(name));
  return Number.isFinite(n) && n >= 1 ? Math.min(60, n) : fallback;
};

export const FPS = read('fps', 12);
export const IDLE_FPS = read('idleFps', 4);
/** Longest simulation step per frame, in seconds (covers the slowest idle rate). */
export const MAX_DT = 1 / Math.min(FPS, IDLE_FPS) + 0.05;

/** Nobody is working or walking: every agent on screen is waiting. */
export function isIdle(model: OfficeModel): boolean {
  for (const a of model.agents.values()) if (a.state !== 'waiting') return false;
  return true;
}

/**
 * Drive `frame` at the paced rate (`awake` keeps the working rate, e.g. while
 * the user drags the view). Returns a stop function. Between frames
 * the page sleeps in a timer rather than waking on every display refresh.
 */
export function startLoop(model: OfficeModel, frame: (now: number) => void, awake: () => boolean = () => false): () => void {
  let raf = 0, timer: ReturnType<typeof setTimeout> | undefined, stopped = false;
  const tick = (now: number) => {
    if (stopped) return;
    frame(now);
    const wait = 1000 / (isIdle(model) && !awake() ? IDLE_FPS : FPS) - (performance.now() - now);
    timer = setTimeout(() => { raf = requestAnimationFrame(tick); }, Math.max(0, wait));
  };
  raf = requestAnimationFrame(tick);
  return () => { stopped = true; clearTimeout(timer); cancelAnimationFrame(raf); };
}

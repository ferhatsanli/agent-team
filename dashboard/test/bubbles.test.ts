// Speech bubbles on the web side: the fx layer's bubble life (20 s, 2 s fade,
// replaced by the same agent's next note) and the demo simulator's notes.
// A tiny fake DOM and frame clock stand in for the browser.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ServerMessage } from '../src/shared/protocol';
import { toSpeech } from '../src/shared/speech';
import { createFx, SAY_SECS } from '../web/src/office/fx';
import { NOTES, Simulator } from '../web/src/office/sim';

interface FakeEl { className: string; textContent: string; style: Record<string, string>; parent: FakeLayer | null; remove(): void }
interface FakeLayer { kids: FakeEl[]; appendChild(el: FakeEl): void }

let now = 0;
let frames: ((t: number) => void)[] = [];
/** Advance the frame clock to `ms`, one frame per 100 ms. */
function runTo(ms: number): void {
  while (now < ms) {
    now = Math.min(ms, now + 100);
    const due = frames; frames = [];
    for (const f of due) f(now);
  }
}

beforeEach(() => {
  now = 0; frames = [];
  vi.stubGlobal('performance', { now: () => now });
  vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => { frames.push(f); return frames.length; });
  vi.stubGlobal('document', {
    createElement: (): FakeEl => {
      const el: FakeEl = { className: '', textContent: '', style: {}, parent: null, remove() { if (el.parent) { el.parent.kids = el.parent.kids.filter((k) => k !== el); el.parent = null; } } };
      return el;
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

function setup() {
  const layer: FakeLayer = { kids: [], appendChild(el) { el.parent = layer; layer.kids.push(el); } };
  const fx = createFx({ layer: layer as unknown as HTMLElement, counterEl: () => undefined, onLand: () => {} });
  return { layer, fx };
}

describe('speech bubble', () => {
  it('shows the note over the agent, stays 20 s and fades over the last 2 s', () => {
    const { layer, fx } = setup();
    fx.say('Running the tests.', () => ({ x: 100, y: 50 }), SAY_SECS, 'dev');
    runTo(100);
    expect(layer.kids).toHaveLength(1);
    const el = layer.kids[0];
    expect(el.className).toBe('say');
    expect(el.textContent).toBe('Running the tests.');
    expect(el.style.transform).toContain('translate(100px, 50px)');
    runTo(17_900);
    expect(el.style.opacity).toBe('1');
    runTo(19_000);
    expect(Number(el.style.opacity)).toBeCloseTo(0.5);
    runTo(19_900);
    expect(layer.kids).toHaveLength(1);
    runTo(20_100);
    expect(layer.kids).toHaveLength(0);
  });

  it('is replaced at once by the same agent\'s next note, not by another agent\'s', () => {
    const { layer, fx } = setup();
    fx.say('First note here.', () => ({ x: 0, y: 0 }), SAY_SECS, 'dev');
    fx.say('Tester note here.', () => ({ x: 0, y: 0 }), SAY_SECS, 'test');
    runTo(5000);
    fx.say('Second note here.', () => ({ x: 0, y: 0 }), SAY_SECS, 'dev');
    runTo(5100);
    expect(layer.kids.map((k) => k.textContent).sort()).toEqual(['Second note here.', 'Tester note here.']);
  });
});

describe('demo simulator notes', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('sends say and log lines for its live agents, with text the speech filter accepts', () => {
    const out: ServerMessage[] = [];
    const sim = new Simulator('solo', (m) => out.push(m));
    sim.start();
    now = 10_000;               // past the 4.5 s warm-up of every agent
    vi.advanceTimersByTime(6000);
    sim.close();
    const says = out.filter((m) => m.kind === 'say');
    const logs = out.filter((m) => m.kind === 'log');
    expect(says.length).toBeGreaterThan(0);
    expect(logs.length).toBe(says.length);
    const ids = new Set(out.flatMap((m) => (m.kind === 'session' ? m.agents.map((a) => a.id) : m.kind === 'agent' ? [m.agent.id] : [])));
    for (const s of says) {
      expect(ids.has(s.agentId)).toBe(true);
      expect(NOTES).toContain(s.text);
    }
    for (const n of NOTES) expect(toSpeech(n)).toBe(n);
  });
});

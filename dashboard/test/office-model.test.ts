import { describe, expect, it } from 'vitest';
import { OfficeModel, roleTag, type Agent, type ModelListener } from '../web/src/office/model';
import type { AgentInfo, ServerMessage } from '../src/shared/protocol.js';

const T = '2026-12-03T10:00:00.000Z';
const info = (id: string, parentId: string | null, kind?: string, state: AgentInfo['state'] = 'working'): AgentInfo => ({ id, parentId, name: id, kind, state, startedAt: T });
const session = (agents: AgentInfo[]): ServerMessage => ({ kind: 'session', sessionId: 's', startedAt: T, source: 'live', rate: 1, counts: { research: 0, code: 0, bug: 0 }, agents, activities: [] });

function setup() {
  const said: [string, string][] = [];
  const noop = () => {};
  const listener: ModelListener = {
    onReset: noop, onSynced: noop, onSpawn: noop, onPromote: noop, onState: noop, onFinish: noop,
    onActivity: noop, onActivityEnd: noop, onEvent: noop, onSay: (a: Agent, t: string) => said.push([a.id, t]),
  };
  const model = new OfficeModel({ setCounts: noop });
  model.attach(listener);
  return { model, said };
}

describe('role tags', () => {
  it('names the root BOSS until a team developer or tester appears, then PM', () => {
    const { model } = setup();
    model.handle(session([info('s', null), info('x', 's', 'Explore')]));
    expect(roleTag(model.root!, model)).toBe('BOSS');
    expect(roleTag(model.agents.get('x')!, model)).toBeNull();
    model.handle({ kind: 'agent', agent: info('d', 's', 'developer'), ts: T });
    model.handle({ kind: 'agent', agent: info('t', 's', 'tester'), ts: T });
    expect(roleTag(model.root!, model)).toBe('PM');
    expect(roleTag(model.agents.get('d')!, model)).toBe('DEV');
    expect(roleTag(model.agents.get('t')!, model)).toBe('TEST');
  });

  it('forgets the team on a new session', () => {
    const { model } = setup();
    model.handle(session([info('s', null), info('d', 's', 'developer')]));
    expect(model.teamSeen).toBe(true);
    model.handle({ kind: 'waiting' });
    expect(model.teamSeen).toBe(false);
  });
});

describe('speech routing', () => {
  it('passes say messages to the renderer only for live agents', () => {
    const { model, said } = setup();
    model.handle(session([info('s', null), info('d', 's', 'developer')]));
    model.handle({ kind: 'say', agentId: 'd', text: 'Fixing the crash.', ts: T });
    model.handle({ kind: 'say', agentId: 'ghost', text: 'Nobody is here.', ts: T });
    model.handle({ kind: 'agent', agent: info('d', 's', 'developer', 'done'), ts: T });
    model.handle({ kind: 'say', agentId: 'd', text: 'Too late now.', ts: T });
    expect(said).toEqual([['d', 'Fixing the crash.']]);
  });
});

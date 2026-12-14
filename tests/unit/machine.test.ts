import { describe, expect, it } from 'vitest';
import { FIXTURE } from '../../src/domain/fixture';
import { type Action, type DemoState, hydrate, initialState, makeReducer } from '../../src/state/machine';

const reducer = makeReducer(FIXTURE);
const run = (actions: Action[], start: DemoState = initialState()) => actions.reduce(reducer, start);

const investigate = (s: DemoState) => {
  const a = reducer(s, { type: 'INVESTIGATE' });
  return reducer(a, { type: 'INVESTIGATION_COMPLETE', runId: a.runId! });
};
const toApproved = () =>
  run(
    [
      { type: 'REVIEW_PLAN' },
      { type: 'REQUEST_APPROVAL' },
      { type: 'SET_CONFIRMATION', field: 'audience', value: true },
      { type: 'SET_CONFIRMATION', field: 'offer', value: true },
      { type: 'APPROVE' },
    ],
    investigate(initialState()),
  );

describe('state machine', () => {
  it('walks the happy path to measured', () => {
    const s = run([{ type: 'LAUNCH' }, { type: 'SHOW_RESULTS' }], toApproved());
    expect(s.stage).toBe('measured');
    expect(s.sendCount).toBe(6736);
    expect(s.sendRecords).toBe(1);
  });

  it('0 → 72 → 0 holds then restores ready', () => {
    let s = investigate(initialState());
    expect(s.stage).toBe('ready');
    s = reducer(s, { type: 'SET_INTAKE', value: 72 });
    expect(s.stage).toBe('held');
    expect(reducer(s, { type: 'REVIEW_PLAN' }).stage).toBe('held');
    s = reducer(s, { type: 'SET_INTAKE', value: 0 });
    expect(s.stage).toBe('ready');
  });

  it('an input change after approval invalidates it and bumps the version', () => {
    let s = toApproved();
    expect(s.approvedVersion).toBe(1);
    s = run([{ type: 'SET_INTAKE', value: 72 }, { type: 'SET_INTAKE', value: 0 }], s);
    expect(s.stage).toBe('ready');
    expect(s.approvedVersion).toBeNull();
    expect(s.proposalVersion).toBe(2);
    const launched = reducer(s, { type: 'LAUNCH' });
    expect(launched.sendCount).toBe(0);
    expect(launched.stage).toBe('ready');
  });

  it('approval needs both confirmations', () => {
    let s = run([{ type: 'REVIEW_PLAN' }, { type: 'REQUEST_APPROVAL' }, { type: 'SET_CONFIRMATION', field: 'offer', value: true }], investigate(initialState()));
    expect(reducer(s, { type: 'APPROVE' }).stage).toBe('pending');
    s = reducer(s, { type: 'SET_CONFIRMATION', field: 'audience', value: true });
    expect(reducer(s, { type: 'APPROVE' }).stage).toBe('approved');
  });

  it('return for revision clears approvals', () => {
    const s = run(
      [{ type: 'REVIEW_PLAN' }, { type: 'REQUEST_APPROVAL' }, { type: 'SET_CONFIRMATION', field: 'offer', value: true }, { type: 'RETURN_FOR_REVISION' }],
      investigate(initialState()),
    );
    expect(s.stage).toBe('review');
    expect(s.approvals).toEqual({ audience: false, offer: false });
  });

  it('launch without approval is rejected and records no send', () => {
    const s = reducer(investigate(initialState()), { type: 'LAUNCH' });
    expect(s.sendCount).toBe(0);
    expect(s.notice).toMatch(/Launch rejected/);
  });

  it('a second launch is rejected without changing the send count', () => {
    const once = reducer(toApproved(), { type: 'LAUNCH' });
    const twice = reducer(once, { type: 'LAUNCH' });
    expect(twice.sendCount).toBe(6736);
    expect(twice.sendRecords).toBe(1);
    expect(twice.stage).toBe('running');
  });

  it('inputs are locked after launch', () => {
    const s = reducer(reducer(toApproved(), { type: 'LAUNCH' }), { type: 'SET_INTAKE', value: 72 });
    expect(s.intake).toBe(0);
    expect(s.stage).toBe('running');
  });

  it('a stale investigation completion after reset cannot resurrect a result', () => {
    const investigating = reducer(initialState(), { type: 'INVESTIGATE' });
    const reset = reducer(investigating, { type: 'RESET' });
    const stale = reducer(reset, { type: 'INVESTIGATION_COMPLETE', runId: investigating.runId! });
    expect(stale.stage).toBe('detected');
    const again = reducer(stale, { type: 'INVESTIGATE' });
    expect(again.runId).not.toBe(investigating.runId);
    expect(reducer(again, { type: 'INVESTIGATION_COMPLETE', runId: investigating.runId! }).stage).toBe('investigating');
  });

  it('hydrate rejects corrupted state', () => {
    expect(hydrate({ schema: 1, stage: 'nope' })).toBeNull();
    expect(hydrate({ ...initialState(), stage: 'running', sendRecords: 0 })).toBeNull();
    expect(hydrate(JSON.parse(JSON.stringify(toApproved())))?.stage).toBe('approved');
  });
});

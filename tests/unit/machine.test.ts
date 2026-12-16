import { describe, expect, it } from 'vitest';
import { portfolio } from '../../src/domain/calc';
import { FIXTURE } from '../../src/domain/fixture';
import { type Action, type DemoState, hydrate, initialState, makeReducer } from '../../src/state/machine';

const reducer = makeReducer(FIXTURE);
const init = () => initialState(FIXTURE);
const run = (actions: Action[], start: DemoState = init()) => actions.reduce(reducer, start);
const REC = portfolio(FIXTURE).recommendedIds;

const investigated = (start: DemoState = { ...init(), introOpen: false }) => {
  const a = reducer(start, { type: 'OPEN_CASE' });
  return reducer(a, { type: 'INVESTIGATION_COMPLETE', runId: a.runId! });
};
const approve: Action[] = [
  { type: 'SET_CONFIRMATION', field: 'audience', value: true },
  { type: 'SET_CONFIRMATION', field: 'offer', value: true },
  { type: 'APPROVE' },
];
const toApproved = () => run([{ type: 'REVIEW_PLAN' }, { type: 'REQUEST_APPROVAL' }, ...approve], investigated());

describe('state machine', () => {
  it('starts on the dashboard with the intro open and the recommended items selected', () => {
    expect(init()).toMatchObject({ view: 'dashboard', stage: 'new', introOpen: true });
    expect(init().plan.items).toEqual(REC);
    expect(reducer(init(), { type: 'CLOSE_INTRO' }).introOpen).toBe(false);
  });

  it('selection can change before approval, in ranked order, and an empty selection cannot be investigated', () => {
    let s = reducer(init(), { type: 'TOGGLE_ITEM', id: 'm-rain-shell' });
    expect(s.plan.items).toHaveLength(13);
    expect(s.plan.items.indexOf('m-rain-shell')).toBe(12);
    s = reducer(s, { type: 'SET_ITEMS', ids: [] });
    const blocked = reducer(s, { type: 'OPEN_CASE' });
    expect(blocked).toMatchObject({ view: 'dashboard', stage: 'new' });
    expect(blocked.notice).toMatch(/at least one item/);
  });

  it('deselecting everything after the investigation blocks the plan; reselecting restores it', () => {
    let s = reducer(investigated(), { type: 'SET_ITEMS', ids: ['kids-fleece'] });
    expect(s.stage).toBe('blocked');
    s = reducer(s, { type: 'SET_ITEMS', ids: REC });
    expect(s.stage).toBe('ready');
  });

  it('the selection is locked once the plan is out for approval', () => {
    const s = run([{ type: 'REVIEW_PLAN' }, { type: 'REQUEST_APPROVAL' }], investigated());
    expect(reducer(s, { type: 'TOGGLE_ITEM', id: REC[0] }).plan.items).toEqual(REC);
  });

  it('walks the happy path, including going bigger, to measured', () => {
    const s = run([{ type: 'LAUNCH' }, { type: 'EXPAND' }, { type: 'REMIND' }, { type: 'SHOW_RESULTS' }], toApproved());
    expect(s.stage).toBe('measured');
    expect(s.sendCount).toBe(46747);
    expect(s.sendRecords).toBe(1);
    expect(s.run).toEqual({ initialOwners: 11687, expandedOwners: 35060, reminded: true });
  });

  it('leaving for the dashboard keeps the campaign where it was', () => {
    const s = run([{ type: 'REVIEW_PLAN' }, { type: 'GO_DASHBOARD' }], investigated());
    expect(s).toMatchObject({ view: 'dashboard', stage: 'review' });
    expect(reducer(s, { type: 'OPEN_CASE' })).toMatchObject({ view: 'case', stage: 'review' });
  });

  it('plan edits only apply during review; test size takes presets or a custom share', () => {
    let s = run([{ type: 'REVIEW_PLAN' }, { type: 'TOGGLE_OFFER', id: 'b20' }, { type: 'TOGGLE_CHANNEL', id: 'ads' }, { type: 'SET_TEST_SHARE', share: 0.1 }], investigated());
    expect(s.plan.offers.b20.included).toBe(true);
    expect(s.plan.channels.ads).toBe(true);
    expect(s.plan.testShare).toBe(0.1);
    expect(reducer(s, { type: 'SET_TEST_SHARE', share: 0.37 }).plan.testShare).toBe(0.37);
    expect(reducer(s, { type: 'SET_TEST_SHARE', share: 1.5 }).plan.testShare).toBe(0.1);
    s = reducer(s, { type: 'REQUEST_APPROVAL' });
    expect(reducer(s, { type: 'TOGGLE_OFFER', id: 'b5' }).plan.offers.b5.included).toBe(false);
  });

  it('an invalid plan cannot be sent for approval', () => {
    const s = run([{ type: 'REVIEW_PLAN' }, { type: 'TOGGLE_OFFER', id: 'b10' }, { type: 'REQUEST_APPROVAL' }], investigated());
    expect(s.stage).toBe('review');
    expect(s.notice).toMatch(/offer/);
  });

  it('approval needs both confirmations and records the approved maximum', () => {
    let s = run([{ type: 'REVIEW_PLAN' }, { type: 'REQUEST_APPROVAL' }, { type: 'SET_CONFIRMATION', field: 'offer', value: true }], investigated());
    expect(s.reviewerMax).toBe(46747);
    expect(reducer(s, { type: 'APPROVE' }).stage).toBe('pending');
    s = run([{ type: 'SET_REVIEWER_MAX', owners: 11687 }, { type: 'SET_CONFIRMATION', field: 'audience', value: true }, { type: 'APPROVE' }], s);
    expect(s).toMatchObject({ stage: 'approved', approvedMax: 11687, approvedVersion: 1 });
    expect(reducer(s, { type: 'SET_REVIEWER_MAX', owners: 23374 }).approvedMax).toBe(11687);
  });

  it('a changed plan after revision goes back as a new version', () => {
    let s = run([{ type: 'REVIEW_PLAN' }, { type: 'REQUEST_APPROVAL' }, { type: 'RETURN_FOR_REVISION' }], investigated());
    expect(s.stage).toBe('review');
    expect(reducer(s, { type: 'REQUEST_APPROVAL' }).proposalVersion).toBe(1);
    s = run([{ type: 'TOGGLE_ITEM', id: 'm-rain-shell' }, { type: 'REQUEST_APPROVAL' }], s);
    expect(s.proposalVersion).toBe(2);
    expect(s.approvals).toEqual({ audience: false, offer: false });
  });

  it('revising an approved plan clears the approval', () => {
    const s = reducer(toApproved(), { type: 'REVISE_PLAN' });
    expect(s).toMatchObject({ stage: 'review', approvedVersion: null, approvedMax: null });
    expect(reducer(s, { type: 'LAUNCH' }).sendCount).toBe(0);
  });

  it('launch without approval is rejected and records no send', () => {
    const s = reducer(investigated(), { type: 'LAUNCH' });
    expect(s.sendCount).toBe(0);
    expect(s.notice).toMatch(/Launch rejected/);
  });

  it('a second launch is rejected without changing the send count', () => {
    const twice = run([{ type: 'LAUNCH' }, { type: 'LAUNCH' }], toApproved());
    expect(twice.sendCount).toBe(11687);
    expect(twice.sendRecords).toBe(1);
  });

  it('cannot expand past the approved maximum, or twice', () => {
    const limited = run(
      [{ type: 'REVIEW_PLAN' }, { type: 'REQUEST_APPROVAL' }, { type: 'SET_REVIEWER_MAX', owners: 11687 }, ...approve, { type: 'LAUNCH' }, { type: 'EXPAND' }],
      investigated(),
    );
    expect(limited.sendCount).toBe(11687);
    expect(limited.notice).toMatch(/approved maximum/);
    const twice = run([{ type: 'LAUNCH' }, { type: 'EXPAND' }, { type: 'EXPAND' }], toApproved());
    expect(twice.sendCount).toBe(46747);
  });

  it('a stale investigation completion after reset cannot resurrect a result', () => {
    const investigating = reducer(init(), { type: 'OPEN_CASE' });
    const reset = reducer(investigating, { type: 'RESET' });
    expect(reducer(reset, { type: 'INVESTIGATION_COMPLETE', runId: investigating.runId! }).stage).toBe('new');
    const again = reducer(reset, { type: 'OPEN_CASE' });
    expect(again.runId).not.toBe(investigating.runId);
    expect(reducer(again, { type: 'INVESTIGATION_COMPLETE', runId: investigating.runId! }).stage).toBe('investigating');
  });

  it('hydrate rejects corrupted, older or unknown-item state', () => {
    expect(hydrate(FIXTURE, { schema: 2, stage: 'new' })).toBeNull();
    expect(hydrate(FIXTURE, { ...init(), stage: 'running', sendRecords: 0 })).toBeNull();
    expect(hydrate(FIXTURE, { ...init(), plan: { ...init().plan, items: ['nope'] } })).toBeNull();
    expect(hydrate(FIXTURE, JSON.parse(JSON.stringify(toApproved())))?.stage).toBe('approved');
  });
});

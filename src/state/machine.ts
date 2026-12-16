import { type EmailCopy, type Plan, type Run, audienceFor, availableFor, defaultPlan, orderIds, testSizeOf } from '../domain/calc';
import type { ChannelId, Fixture, OfferId } from '../domain/fixture';
import { checkExpand, checkLaunch, evaluateReadiness, planProblems } from '../domain/guards';

/**
 * One reducer, explicit stages for this week’s campaign:
 * new → investigating → ready | blocked → review → pending → approved → running → measured
 * `view` decides whether the dashboard or the campaign is on screen; it never changes the stage.
 * Transitions are enforced here; buttons only mirror what the reducer allows.
 */
export type Stage = 'new' | 'investigating' | 'ready' | 'blocked' | 'review' | 'pending' | 'approved' | 'running' | 'measured';
export const STAGES: Stage[] = ['new', 'investigating', 'ready', 'blocked', 'review', 'pending', 'approved', 'running', 'measured'];

/** Stages in which the item selection can still change. */
export const SELECTION_STAGES: Stage[] = ['new', 'investigating', 'ready', 'blocked', 'review'];

export type Role = 'Growth manager' | 'Approver (simulated)' | 'Agent (simulated)' | 'System';

export interface LogEntry {
  at: number; // simulated minutes from the start of day 0
  role: Role;
  version: number;
  text: string;
}

export interface DemoState {
  schema: 3;
  epoch: number;
  runId: number | null;
  introOpen: boolean;
  view: 'dashboard' | 'case';
  stage: Stage;
  plan: Plan;
  proposalVersion: number;
  submittedPlan: string | null;
  approvals: { audience: boolean; offer: boolean };
  reviewerMax: number;
  approvedVersion: number | null;
  approvedMax: number | null;
  sendCount: number;
  sendRecords: number;
  run: Run | null;
  clock: number;
  log: LogEntry[];
  notice: string | null;
}

export type Action =
  | { type: 'CLOSE_INTRO' }
  | { type: 'OPEN_INTRO' }
  | { type: 'OPEN_CASE' }
  | { type: 'GO_DASHBOARD' }
  | { type: 'TOGGLE_ITEM'; id: string }
  | { type: 'SET_ITEMS'; ids: string[] }
  | { type: 'INVESTIGATION_COMPLETE'; runId: number }
  | { type: 'REVIEW_PLAN' }
  | { type: 'TOGGLE_OFFER'; id: OfferId }
  | { type: 'SET_WEIGHT'; id: OfferId; weight: number }
  | { type: 'TOGGLE_CHANNEL'; id: ChannelId }
  | { type: 'SET_TEST_SHARE'; share: number }
  | { type: 'EDIT_EMAIL'; id: OfferId; copy: EmailCopy }
  | { type: 'RESET_EMAIL'; id: OfferId }
  | { type: 'REQUEST_APPROVAL' }
  | { type: 'SET_CONFIRMATION'; field: 'audience' | 'offer'; value: boolean }
  | { type: 'SET_REVIEWER_MAX'; owners: number }
  | { type: 'APPROVE' }
  | { type: 'RETURN_FOR_REVISION' }
  | { type: 'REVISE_PLAN' }
  | { type: 'LAUNCH' }
  | { type: 'EXPAND' }
  | { type: 'REMIND' }
  | { type: 'SHOW_RESULTS' }
  | { type: 'RESET' };

export const DAY = 24 * 60;
export const SNAPSHOT_DAY = 5;
export const RESULTS_DAY = 45;

export function initialState(f: Fixture, epoch = 0): DemoState {
  const plan = defaultPlan(f);
  return {
    schema: 3,
    epoch,
    runId: null,
    introOpen: true,
    view: 'dashboard',
    stage: 'new',
    plan,
    proposalVersion: 1,
    submittedPlan: null,
    approvals: { audience: false, offer: false },
    reviewerMax: availableFor(f, plan.items),
    approvedVersion: null,
    approvedMax: null,
    sendCount: 0,
    sendRecords: 0,
    run: null,
    clock: 9 * 60,
    log: [],
    notice: null,
  };
}

const fmt = (n: number) => n.toLocaleString('en-US');
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The approver can allow the starting size, half of the available owners, or all of them. */
export function reviewerOptions(f: Fixture, plan: Plan): number[] {
  const start = testSizeOf(f, plan);
  const all = availableFor(f, plan.items);
  return [...new Set([start, Math.round(all / 2), all])].filter((n) => n >= start).sort((a, b) => a - b);
}

export function makeReducer(f: Fixture) {
  return function reducer(state: DemoState, action: Action): DemoState {
    const log = (s: DemoState, role: Role, text: string, advance = 1): DemoState => ({
      ...s,
      clock: s.clock + advance,
      log: [...s.log, { at: s.clock + advance, role, version: s.proposalVersion, text }],
    });
    const editPlan = (fn: (p: Plan) => Plan): DemoState => (state.stage === 'review' ? { ...state, plan: fn(state.plan), notice: null } : state);

    const setItems = (ids: string[]): DemoState => {
      if (!SELECTION_STAGES.includes(state.stage)) return state;
      const items = orderIds(f, ids);
      let next: DemoState = { ...state, plan: { ...state.plan, items }, notice: null };
      if (state.stage === 'ready' || state.stage === 'blocked') {
        next = { ...next, stage: evaluateReadiness(f, items).kind === 'ready' ? 'ready' : 'blocked' };
      }
      return next;
    };

    switch (action.type) {
      case 'CLOSE_INTRO':
        return { ...state, introOpen: false };
      case 'OPEN_INTRO':
        return { ...state, introOpen: true };

      case 'GO_DASHBOARD':
        return { ...state, view: 'dashboard', notice: null };

      case 'TOGGLE_ITEM': {
        const has = state.plan.items.includes(action.id);
        return setItems(has ? state.plan.items.filter((i) => i !== action.id) : [...state.plan.items, action.id]);
      }
      case 'SET_ITEMS':
        return setItems(action.ids);

      case 'OPEN_CASE': {
        if (state.stage !== 'new') return { ...state, view: 'case' };
        if (!state.plan.items.length) return { ...state, notice: 'Choose at least one item to investigate.' };
        const runId = state.epoch * 1000 + state.log.length + 1;
        return log(
          { ...state, view: 'case', stage: 'investigating', runId, notice: null },
          'Growth manager',
          `Opened an investigation into ${plural(state.plan.items.length, 'item')}.`,
        );
      }

      case 'INVESTIGATION_COMPLETE': {
        // A stale timer (for example from before a reset) can never resurrect an old result.
        if (state.stage !== 'investigating' || action.runId !== state.runId) return state;
        const ready = evaluateReadiness(f, state.plan.items).kind === 'ready';
        return log(
          { ...state, stage: ready ? 'ready' : 'blocked' },
          'Agent (simulated)',
          ready ? 'Completed 3 checks. Recommended testing trade-in bonuses.' : 'Completed 3 checks. Outreach is blocked.',
          2,
        );
      }

      case 'REVIEW_PLAN':
        if (state.stage !== 'ready') return state;
        return log({ ...state, stage: 'review' }, 'Growth manager', 'Opened the trade-in plan.', 3);

      case 'TOGGLE_OFFER':
        return editPlan((p) => ({ ...p, offers: { ...p.offers, [action.id]: { ...p.offers[action.id], included: !p.offers[action.id].included } } }));
      case 'SET_WEIGHT': {
        const weight = Math.max(0, Math.min(100, Math.round(action.weight)));
        return editPlan((p) => ({ ...p, offers: { ...p.offers, [action.id]: { ...p.offers[action.id], weight } } }));
      }
      case 'TOGGLE_CHANNEL':
        return editPlan((p) => ({ ...p, channels: { ...p.channels, [action.id]: !p.channels[action.id] } }));
      case 'SET_TEST_SHARE': {
        if (!Number.isFinite(action.share) || action.share <= 0 || action.share > 1) return state;
        return editPlan((p) => ({ ...p, testShare: action.share }));
      }
      case 'EDIT_EMAIL':
        return editPlan((p) => ({ ...p, emails: { ...p.emails, [action.id]: action.copy } }));
      case 'RESET_EMAIL':
        return editPlan((p) => {
          const emails = { ...p.emails };
          delete emails[action.id];
          return { ...p, emails };
        });

      case 'REQUEST_APPROVAL': {
        if (state.stage !== 'review') return state;
        const problems = planProblems(f, state.plan);
        if (problems.length) return { ...state, notice: problems[0] };
        const serialized = JSON.stringify(state.plan);
        const version = state.submittedPlan !== null && state.submittedPlan !== serialized ? state.proposalVersion + 1 : state.proposalVersion;
        const options = reviewerOptions(f, state.plan);
        return log(
          {
            ...state,
            stage: 'pending',
            proposalVersion: version,
            submittedPlan: serialized,
            approvals: { audience: false, offer: false },
            reviewerMax: options[options.length - 1],
            approvedVersion: null,
            approvedMax: null,
            notice: null,
          },
          'Growth manager',
          `Requested approval for proposal v${version}. No one was contacted.`,
          6,
        );
      }

      case 'SET_CONFIRMATION':
        if (state.stage !== 'pending') return state;
        return { ...state, approvals: { ...state.approvals, [action.field]: action.value } };

      case 'SET_REVIEWER_MAX':
        if (state.stage !== 'pending' || !reviewerOptions(f, state.plan).includes(action.owners)) return state;
        return { ...state, reviewerMax: action.owners };

      case 'APPROVE':
        if (state.stage !== 'pending' || !state.approvals.audience || !state.approvals.offer) return state;
        return log(
          { ...state, stage: 'approved', approvedVersion: state.proposalVersion, approvedMax: state.reviewerMax },
          'Approver (simulated)',
          `Approved v${state.proposalVersion}: start with ${fmt(testSizeOf(f, state.plan))} owners, up to ${fmt(state.reviewerMax)}.`,
          42,
        );

      case 'RETURN_FOR_REVISION':
        if (state.stage !== 'pending') return state;
        return log(
          { ...state, stage: 'review', approvals: { audience: false, offer: false }, approvedVersion: null, approvedMax: null },
          'Approver (simulated)',
          `Returned v${state.proposalVersion} for revision.`,
          18,
        );

      case 'REVISE_PLAN':
        if (state.stage !== 'approved') return state;
        return log(
          { ...state, stage: 'review', approvals: { audience: false, offer: false }, approvedVersion: null, approvedMax: null },
          'Growth manager',
          `Reopened the plan. Approval for v${state.proposalVersion} no longer applies.`,
        );

      case 'LAUNCH': {
        const check =
          state.stage === 'approved'
            ? checkLaunch(f, state.plan, {
                approvedVersion: state.approvedVersion,
                proposalVersion: state.proposalVersion,
                approvedMax: state.approvedMax,
                sendCount: state.sendCount,
              })
            : ({ ok: false, reason: state.sendCount > 0 ? 'A send is already recorded for this proposal.' : 'Approval is missing.' } as const);
        if (!check.ok) return log({ ...state, notice: `Launch rejected. ${check.reason}` }, 'System', `Launch rejected. ${check.reason}`, 0);
        const owners = testSizeOf(f, state.plan);
        let next = log(
          {
            ...state,
            stage: 'running',
            sendCount: owners,
            sendRecords: state.sendRecords + 1,
            run: { initialOwners: owners, expandedOwners: 0, reminded: false },
            notice: null,
          },
          'Growth manager',
          `Launched v${state.proposalVersion} to ${fmt(owners)} owners. ${fmt(audienceFor(f, state.plan.items).holdout)} held out.`,
          5,
        );
        next = { ...next, clock: SNAPSHOT_DAY * DAY + 9 * 60 };
        return { ...next, log: [...next.log, { at: next.clock, role: 'System', version: next.proposalVersion, text: `Jumped to day ${SNAPSHOT_DAY}.` }] };
      }

      case 'EXPAND': {
        if (state.stage !== 'running' || !state.run) return state;
        const check = checkExpand(state.sendCount, state.approvedMax, state.run.expandedOwners > 0);
        if (!check.ok) return { ...state, notice: check.reason };
        const extra = state.approvedMax! - state.sendCount;
        return log(
          { ...state, sendCount: state.sendCount + extra, run: { ...state.run, expandedOwners: extra }, notice: null },
          'Growth manager',
          `Expanded the test to ${fmt(extra)} more owners, within the approved ${fmt(state.approvedMax!)}.`,
        );
      }

      case 'REMIND': {
        if (state.stage !== 'running' || !state.run || state.run.reminded) return state;
        return log({ ...state, run: { ...state.run, reminded: true } }, 'Growth manager', 'Sent one reminder to owners who opened but haven’t signed up.');
      }

      case 'SHOW_RESULTS': {
        if (state.stage !== 'running') return state;
        const clock = RESULTS_DAY * DAY + 9 * 60;
        return {
          ...state,
          stage: 'measured',
          clock,
          log: [...state.log, { at: clock, role: 'System', version: state.proposalVersion, text: `Jumped to day ${RESULTS_DAY}. Results measured against the holdout.` }],
        };
      }

      case 'RESET':
        return initialState(f, state.epoch + 1);

      default:
        return state;
    }
  };
}

export function formatClock(minutes: number): string {
  const day = Math.floor(minutes / DAY);
  const m = minutes % DAY;
  return `Day ${day} · ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** Validates persisted state so a corrupted or older session can never put the UI in a bad place. */
export function hydrate(f: Fixture, raw: unknown): DemoState | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<DemoState>;
  if (s.schema !== 3 || !STAGES.includes(s.stage as Stage)) return null;
  if (s.view !== 'dashboard' && s.view !== 'case') return null;
  if (!s.plan || !Array.isArray(s.plan.items) || typeof s.plan.testShare !== 'number') return null;
  if (s.plan.items.some((id) => !f.items.some((i) => i.id === id))) return null;
  if (typeof s.proposalVersion !== 'number' || typeof s.sendCount !== 'number' || !Array.isArray(s.log)) return null;
  if ((s.stage === 'running' || s.stage === 'measured') && (s.sendRecords !== 1 || !s.run)) return null;
  return { ...initialState(f), ...s } as DemoState;
}

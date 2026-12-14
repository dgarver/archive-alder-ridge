import { assignment } from '../domain/calc';
import type { Fixture, IntakeChoice } from '../domain/fixture';
import { INTAKE_CHOICES } from '../domain/fixture';
import { checkLaunch, evaluateReadiness } from '../domain/guards';

/**
 * One reducer, explicit states:
 * detected → investigating → ready | held → review → pending → approved → running → measured
 * Transitions are enforced here; buttons only mirror what the reducer allows.
 */
export type Stage =
  | 'detected'
  | 'investigating'
  | 'ready'
  | 'held'
  | 'review'
  | 'pending'
  | 'approved'
  | 'running'
  | 'measured';

export const STAGES: Stage[] = ['detected', 'investigating', 'ready', 'held', 'review', 'pending', 'approved', 'running', 'measured'];

export type Role = 'Growth manager' | 'Brand reviewer (simulated)' | 'Agent (simulated)' | 'System';

export interface LogEntry {
  at: number; // simulated minutes since case opened
  role: Role;
  version: number;
  text: string;
}

export interface DemoState {
  schema: 1;
  epoch: number;
  runId: number | null;
  stage: Stage;
  intake: IntakeChoice;
  proposalVersion: number;
  approvals: { audience: boolean; offer: boolean };
  approvedVersion: number | null;
  sendCount: number;
  sendRecords: number;
  clock: number;
  log: LogEntry[];
  notice: string | null;
}

export type Action =
  | { type: 'INVESTIGATE' }
  | { type: 'INVESTIGATION_COMPLETE'; runId: number }
  | { type: 'SET_INTAKE'; value: IntakeChoice }
  | { type: 'REVIEW_PLAN' }
  | { type: 'REQUEST_APPROVAL' }
  | { type: 'SET_CONFIRMATION'; field: 'audience' | 'offer'; value: boolean }
  | { type: 'APPROVE' }
  | { type: 'RETURN_FOR_REVISION' }
  | { type: 'LAUNCH' }
  | { type: 'SHOW_RESULTS' }
  | { type: 'RESET' };

export const DAY = 24 * 60;
export const RESULTS_DAY = 45;

export function initialState(epoch = 0): DemoState {
  return {
    schema: 1,
    epoch,
    runId: null,
    stage: 'detected',
    intake: 0,
    proposalVersion: 1,
    approvals: { audience: false, offer: false },
    approvedVersion: null,
    sendCount: 0,
    sendRecords: 0,
    clock: 9 * 60,
    log: [],
    notice: null,
  };
}

const PRE_LAUNCH: Stage[] = ['investigating', 'ready', 'held', 'review', 'pending', 'approved'];
const PROPOSAL_STAGES: Stage[] = ['review', 'pending', 'approved'];

export function makeReducer(f: Fixture) {
  const settle = (intake: IntakeChoice): Stage => (evaluateReadiness(f, intake).kind === 'ready' ? 'ready' : 'held');

  return function reducer(state: DemoState, action: Action): DemoState {
    const log = (s: DemoState, role: Role, text: string, advance = 1): DemoState => ({
      ...s,
      clock: s.clock + advance,
      log: [...s.log, { at: s.clock + advance, role, version: s.proposalVersion, text }],
    });

    switch (action.type) {
      case 'INVESTIGATE': {
        if (state.stage !== 'detected') return state;
        const runId = state.epoch * 1000 + state.log.length + 1;
        return log({ ...state, stage: 'investigating', runId, notice: null }, 'Growth manager', 'Asked the agent to investigate the shortage.');
      }

      case 'INVESTIGATION_COMPLETE': {
        // A stale timer (e.g. from before a reset) can never resurrect an old result.
        if (state.stage !== 'investigating' || action.runId !== state.runId) return state;
        const stage = settle(state.intake);
        return log(
          { ...state, stage },
          'Agent (simulated)',
          stage === 'ready' ? 'Completed 5 checks. Recommended a capped trade-in test.' : 'Completed 5 checks. Recommended holding outreach.',
          2,
        );
      }

      case 'SET_INTAKE': {
        if (!INTAKE_CHOICES.includes(action.value)) return state;
        if (!PRE_LAUNCH.includes(state.stage) || state.sendCount > 0) {
          return { ...state, notice: 'Inputs are locked after launch.' };
        }
        if (action.value === state.intake) return state;
        if (state.stage === 'investigating') return { ...state, intake: action.value };

        const hadProposal = PROPOSAL_STAGES.includes(state.stage);
        const hadApproval = state.approvedVersion !== null || state.approvals.audience || state.approvals.offer;
        let next: DemoState = {
          ...state,
          intake: action.value,
          stage: settle(action.value),
          approvals: { audience: false, offer: false },
          approvedVersion: null,
          proposalVersion: hadProposal ? state.proposalVersion + 1 : state.proposalVersion,
          notice: hadApproval ? 'Input changed before launch. The previous approval no longer applies.' : null,
        };
        next = log(next, 'Growth manager', `Changed matching units in intake to ${action.value}.`);
        if (hadApproval) next = log(next, 'System', `Approval for v${state.proposalVersion} invalidated. Returned to investigation.`, 0);
        return next;
      }

      case 'REVIEW_PLAN': {
        if (state.stage !== 'ready' || evaluateReadiness(f, state.intake).kind !== 'ready') return state;
        return log({ ...state, stage: 'review', notice: null }, 'Growth manager', 'Opened the trade-in plan for review.', 3);
      }

      case 'REQUEST_APPROVAL': {
        if (state.stage !== 'review') return state;
        return log(
          { ...state, stage: 'pending', approvals: { audience: false, offer: false }, approvedVersion: null, notice: null },
          'Growth manager',
          `Requested brand approval for proposal v${state.proposalVersion}. No one was contacted.`,
          6,
        );
      }

      case 'SET_CONFIRMATION': {
        if (state.stage !== 'pending') return state;
        return { ...state, approvals: { ...state.approvals, [action.field]: action.value } };
      }

      case 'APPROVE': {
        if (state.stage !== 'pending' || !state.approvals.audience || !state.approvals.offer) return state;
        return log(
          { ...state, stage: 'approved', approvedVersion: state.proposalVersion },
          'Brand reviewer (simulated)',
          `Approved offer and audience for v${state.proposalVersion}.`,
          42,
        );
      }

      case 'RETURN_FOR_REVISION': {
        if (state.stage !== 'pending') return state;
        return log(
          { ...state, stage: 'review', approvals: { audience: false, offer: false }, approvedVersion: null },
          'Brand reviewer (simulated)',
          `Returned v${state.proposalVersion} for revision. Approvals cleared.`,
          18,
        );
      }

      case 'LAUNCH': {
        const check =
          state.stage === 'approved'
            ? checkLaunch(f, state.intake, {
                approvedVersion: state.approvedVersion,
                proposalVersion: state.proposalVersion,
                sendCount: state.sendCount,
                reservations: 0,
              })
            : ({ ok: false, reason: state.sendCount > 0 ? 'A send is already recorded for this proposal.' : 'Brand approval is missing.' } as const);
        if (!check.ok) {
          // Rejected: send count is never changed.
          return log({ ...state, notice: `Launch rejected. ${check.reason}` }, 'System', `Launch rejected. ${check.reason}`, 0);
        }
        const a = assignment(f);
        const launched = log(
          { ...state, stage: 'running', sendCount: a.outreach, sendRecords: state.sendRecords + 1, notice: null },
          'Growth manager',
          `Launched simulated test of v${state.proposalVersion}: ${a.outreach.toLocaleString('en-US')} simulated emails, ${a.holdout.toLocaleString('en-US')} held out.`,
          5,
        );
        return log(launched, 'System', `Pre-launch recheck passed: intake ${state.intake}, permissions current, cap ${f.offer.reservationCap}.`, 0);
      }

      case 'SHOW_RESULTS': {
        if (state.stage !== 'running') return state;
        const next = { ...state, stage: 'measured' as const, clock: RESULTS_DAY * DAY + 9 * 60 };
        return { ...next, log: [...next.log, { at: next.clock, role: 'System', version: state.proposalVersion, text: 'Jumped to day 45. Results measured against the holdout.' }] };
      }

      case 'RESET':
        return initialState(state.epoch + 1);

      default:
        return state;
    }
  };
}

export function formatClock(minutes: number): string {
  const day = Math.floor(minutes / DAY);
  const m = minutes % DAY;
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return `Day ${day} · ${hh}:${mm}`;
}

/** Validates persisted state so a corrupted or older session can never put the UI in a bad place. */
export function hydrate(raw: unknown): DemoState | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<DemoState>;
  if (s.schema !== 1 || !STAGES.includes(s.stage as Stage)) return null;
  if (!INTAKE_CHOICES.includes(s.intake as IntakeChoice)) return null;
  if (typeof s.proposalVersion !== 'number' || typeof s.sendCount !== 'number' || !Array.isArray(s.log)) return null;
  if ((s.stage === 'running' || s.stage === 'measured') && s.sendRecords !== 1) return null;
  return { ...initialState(), ...s } as DemoState;
}

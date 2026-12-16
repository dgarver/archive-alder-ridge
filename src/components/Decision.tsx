import { forwardRef, useEffect, useState, type ReactNode } from 'react';
import {
  allocate,
  audienceFor,
  demandFor,
  downside,
  forecastPlan,
  num,
  offerById,
  recommendedOffer,
  resultRecommendation,
  signedUsd,
  simulateResults,
  testSizeOf,
  usd,
} from '../domain/calc';
import { FIXTURE as F } from '../domain/fixture';
import { checkLaunch, evaluateReadiness, planProblems } from '../domain/guards';
import { formatClock, reviewerOptions, type Action, type DemoState } from '../state/machine';
import { testSnapshot } from './Panels';

interface Props {
  state: DemoState;
  revealed: number;
  dispatch: (a: Action) => void;
}

/** The narrow column: the current decision, its supporting numbers and one dominant action. */
export const Decision = forwardRef<HTMLHeadingElement, Props>(function Decision({ state, revealed, dispatch }, headingRef) {
  const reviewer = state.stage === 'pending';
  const armed = useArmed(state.stage);
  return (
    <aside className={`decision ${reviewer ? 'reviewer' : ''} ${armed ? '' : 'arming'}`} aria-labelledby="decision-h" data-stage={state.stage}>
      <p className="eyebrow">{reviewer ? `Simulated approver · ${F.brand} CRM lead` : 'Current decision · Growth manager'}</p>
      <Body state={state} revealed={revealed} dispatch={dispatch} headingRef={headingRef} />
      {state.notice && state.view === 'case' && (
        <p className="notice" role="alert">
          {state.notice}
        </p>
      )}
      <ActivityLog state={state} />
    </aside>
  );
});

/**
 * A new primary action replaces the old one in the same spot. Ignore pointer clicks for a
 * moment after each stage change, so a double-click on Launch can't also skip day 5.
 */
const ARM_MS = 500;
function useArmed(stage: string) {
  const [armed, setArmed] = useState(true);
  const [seen, setSeen] = useState(stage);
  if (seen !== stage) {
    setSeen(stage);
    setArmed(false);
  }
  useEffect(() => {
    if (armed) return;
    const t = window.setTimeout(() => setArmed(true), ARM_MS);
    return () => window.clearTimeout(t);
  }, [armed]);
  return armed;
}

function H({ children, headingRef }: { children: ReactNode; headingRef: React.ForwardedRef<HTMLHeadingElement> }) {
  return (
    <h2 id="decision-h" ref={headingRef} tabIndex={-1} className="decision-h">
      {children}
    </h2>
  );
}

function Numbers({ items }: { items: [string, string][] }) {
  return (
    <dl className="decision-numbers">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function planLabel(state: DemoState) {
  const offers = allocate(state.plan, testSizeOf(F, state.plan)).map((g) => `$${offerById(F, g.id).bonus}`);
  const channels = F.channels.filter((c) => state.plan.channels[c.id]).map((c) => c.label.toLowerCase());
  return `${offers.join(' + ')} bonus${offers.length > 1 ? 'es' : ''} by ${channels.join(' + ') || 'no channel'}`;
}

function Body({ state, revealed, dispatch, headingRef }: Props & { headingRef: React.ForwardedRef<HTMLHeadingElement> }) {
  const items = state.plan.items;
  const readiness = evaluateReadiness(F, items);
  const size = testSizeOf(F, state.plan);

  switch (state.stage) {
    case 'new':
    case 'investigating':
      return (
        <>
          <H headingRef={headingRef}>Can trade-ins close these gaps?</H>
          <p role="status">{revealed} of 3 checks complete.</p>
          <p className="small muted">The agent checks demand and supply across {items.length} items, who you can reach and your inspection standards.</p>
        </>
      );

    case 'blocked':
      return (
        <>
          <span className="tag tag-warn">{readiness.kind === 'ready' ? 'Ready' : 'Blocked'}</span>
          <H headingRef={headingRef}>{readiness.kind === 'no_campaign' ? 'Recommend no campaign.' : 'Outreach is blocked.'}</H>
          <ul className="small">
            {readiness.kind === 'blocked' && readiness.blockers.map((b) => <li key={b.code}>{b.missing} Owner: {b.team}.</li>)}
            {readiness.kind === 'no_campaign' && readiness.failing.map((x) => <li key={x}>{x}</li>)}
          </ul>
          <p className="small muted">Change the items with the filter above, or go back to the opportunities.</p>
        </>
      );

    case 'ready': {
      const all = forecastPlan(F, { ...state.plan, testShare: 1, offers: soloOffer(recommendedOffer(F, items)), channels: { email: true, ads: false, mail: false } });
      return (
        <>
          <span className="tag tag-ok">Recommendation</span>
          <H headingRef={headingRef}>{readiness.kind === 'ready' ? readiness.summary : 'Review the findings.'}</H>
          <Numbers
            items={[
              ['Unmet demand, next 6 weeks', `~${num(demandFor(F, items).unmet)} items`],
              ['Past buyers you can ask', num(audienceFor(F, items).eligible)],
              ['Best offer, all owners', `${signedUsd(all.lift)} net`],
            ]}
          />
          <button className="primary" onClick={() => dispatch({ type: 'REVIEW_PLAN' })}>
            Review trade-in plans
          </button>
        </>
      );
    }

    case 'review': {
      const fc = forecastPlan(F, state.plan);
      const problems = planProblems(F, state.plan);
      return (
        <>
          <span className="tag">Proposal v{state.proposalVersion} · Your plan</span>
          <H headingRef={headingRef}>
            {planLabel(state)}, starting with {num(size)} owners
          </H>
          <Numbers
            items={[
              ['Forecast items', num(fc.accepted)],
              ['Net benefit', signedUsd(fc.lift)],
              ['Cost (bonus + outreach)', usd(fc.campaignCost)],
              ['If items sell slower', signedUsd(downside(F, state.plan).lift)],
            ]}
          />
          <button
            className="primary"
            disabled={problems.length > 0}
            aria-describedby={problems.length ? 'plan-problems' : undefined}
            onClick={() => dispatch({ type: 'REQUEST_APPROVAL' })}
          >
            Request approval
          </button>
          {problems.length > 0 ? (
            <p id="plan-problems" className="small notice-inline">
              {problems.join(' ')}
            </p>
          ) : (
            <p className="small muted">Sends this exact plan to your CRM lead for sign-off. Nothing goes to customers.</p>
          )}
        </>
      );
    }

    case 'pending': {
      const both = state.approvals.audience && state.approvals.offer;
      const options = reviewerOptions(F, state.plan);
      return (
        <>
          <H headingRef={headingRef}>Approve proposal v{state.proposalVersion}?</H>
          <p className="small">No one has been contacted. Confirm each part separately.</p>
          <label className="confirm">
            <input type="checkbox" checked={state.approvals.audience} onChange={(e) => dispatch({ type: 'SET_CONFIRMATION', field: 'audience', value: e.target.checked })} />
            <span>I approve the audience: past buyers of {items.length} items, with the exclusions and a holdout.</span>
          </label>
          <label className="confirm">
            <input type="checkbox" checked={state.approvals.offer} onChange={(e) => dispatch({ type: 'SET_CONFIRMATION', field: 'offer', value: e.target.checked })} />
            <span>I approve the offer and the message: {planLabel(state)}.</span>
          </label>
          <fieldset className="max-size">
            <legend>Largest test we’ll allow</legend>
            {options.map((o) => (
              <label key={o} className="confirm">
                <input type="radio" name="reviewer-max" checked={state.reviewerMax === o} onChange={() => dispatch({ type: 'SET_REVIEWER_MAX', owners: o })} />
                <span>
                  {num(o)} owners{o === size ? ' (the starting size, no expansion)' : ''}
                </span>
              </label>
            ))}
          </fieldset>
          <button className="primary" disabled={!both} aria-describedby={both ? undefined : 'approve-hint'} onClick={() => dispatch({ type: 'APPROVE' })}>
            Approve offer and audience
          </button>
          {!both && (
            <p id="approve-hint" className="small muted">
              Both approvals are required.
            </p>
          )}
          <button className="secondary" onClick={() => dispatch({ type: 'RETURN_FOR_REVISION' })}>
            Return for revision
          </button>
        </>
      );
    }

    case 'approved': {
      const check = checkLaunch(F, state.plan, {
        approvedVersion: state.approvedVersion,
        proposalVersion: state.proposalVersion,
        approvedMax: state.approvedMax,
        sendCount: state.sendCount,
      });
      return (
        <>
          <span className="tag tag-ok">Approved · v{state.approvedVersion}</span>
          <H headingRef={headingRef}>Your CRM lead approved the plan.</H>
          <ul className="checks small">
            <li><span className={`tag ${check.ok ? 'tag-ok' : 'tag-warn'}`}>{check.ok ? 'OK' : 'Check'}</span> Approval covers this version</li>
            <li><span className="tag tag-ok">OK</span> Start with {num(size)}, up to {num(state.approvedMax ?? 0)} approved</li>
            <li><span className="tag tag-ok">OK</span> Customer data and permissions are current</li>
          </ul>
          <LaunchButton owners={size} dispatch={dispatch} />
          <p className="small muted">Records one simulated send. No email leaves this page.</p>
          <button className="secondary" onClick={() => dispatch({ type: 'REVISE_PLAN' })}>
            Revise plan
          </button>
        </>
      );
    }

    case 'running': {
      const { s } = testSnapshot(state);
      return (
        <>
          <span className="tag tag-ok">Day 5 · Simulated</span>
          <H headingRef={headingRef}>{num(s.signups)} owners signed up in 5 days</H>
          <Numbers
            items={[
              ['Owners contacted', num(state.sendCount)],
              ['Held out', num(audienceFor(F, items).holdout)],
              ['Projected items by day 45', `${s.projectedLow}–${s.projectedHigh}`],
            ]}
          />
          <button className="primary" onClick={() => dispatch({ type: 'SHOW_RESULTS' })}>
            View day 45 results
          </button>
          <p className="small muted">An explicit time jump. Next steps in the panel apply before it.</p>
        </>
      );
    }

    case 'measured': {
      const r = simulateResults(F, state.plan, state.run!);
      const rec = resultRecommendation(r, r.groups.length > 1);
      return (
        <>
          <span className="tag tag-ok">Day 45 · Measured</span>
          <H headingRef={headingRef}>{rec.headline}</H>
          <p>
            The campaign earned an estimated <strong>{usd(r.incrementalContribution)}</strong> more for {F.brand} and added {num(r.accepted)} items. We still need
            to check whether these sales took buyers from other items.
          </p>
          <button className="secondary" onClick={() => dispatch({ type: 'GO_DASHBOARD' })}>
            Back to opportunities
          </button>
        </>
      );
    }
  }
}

function soloOffer(id: 'b5' | 'b10' | 'b20') {
  return { b5: { included: id === 'b5', weight: 50 }, b10: { included: id === 'b10', weight: 50 }, b20: { included: id === 'b20', weight: 50 } };
}

/** Disables itself on click; the reducer is the real double-send guard. */
function LaunchButton({ owners, dispatch }: { owners: number; dispatch: (a: Action) => void }) {
  return (
    <button
      className="primary"
      onClick={(e) => {
        e.currentTarget.disabled = true;
        dispatch({ type: 'LAUNCH' });
      }}
    >
      Launch test to {num(owners)} owners
    </button>
  );
}

function ActivityLog({ state }: { state: DemoState }) {
  if (!state.log.length) return null;
  return (
    <details className="log">
      <summary>Activity log ({state.log.length})</summary>
      <ol>
        {[...state.log].reverse().map((e, i) => (
          <li key={state.log.length - i}>
            <span className="log-meta">
              {formatClock(e.at)} · {e.role} · v{e.version}
            </span>
            <span>{e.text}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}

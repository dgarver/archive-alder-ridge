import { forwardRef } from 'react';
import { assignment, creditExposure, forecast, num, results, resultRecommendation, signedUsd, timeline, usd, audienceWaterfall } from '../domain/calc';
import { FIXTURE as F } from '../domain/fixture';
import { checkLaunch, evaluateReadiness } from '../domain/guards';
import { formatClock, type Action, type DemoState } from '../state/machine';
import { DAY_ONE } from './Panels';

interface Props {
  state: DemoState;
  revealed: number;
  dispatch: (a: Action) => void;
}

/** The narrow column: current decision, its supporting numbers and the one dominant action. */
export const Decision = forwardRef<HTMLHeadingElement, Props>(function Decision({ state, revealed, dispatch }, headingRef) {
  const reviewer = state.stage === 'pending';
  return (
    <aside className={`decision ${reviewer ? 'reviewer' : ''}`} aria-labelledby="decision-h" data-stage={state.stage}>
      <p className="eyebrow">{reviewer ? 'Simulated brand reviewer view · Alder Ridge' : 'Current decision · Growth manager'}</p>
      <Body state={state} revealed={revealed} dispatch={dispatch} headingRef={headingRef} />
      {state.notice && (
        <p className="notice" role="alert">
          {state.notice}
        </p>
      )}
      <ActivityLog state={state} />
    </aside>
  );
});

function H({ children, headingRef }: { children: React.ReactNode; headingRef: React.ForwardedRef<HTMLHeadingElement> }) {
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
          <dd className="num">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Body({ state, revealed, dispatch, headingRef }: Props & { headingRef: React.ForwardedRef<HTMLHeadingElement> }) {
  const readiness = evaluateReadiness(F, state.intake);
  const fc = forecast(F);
  const asg = assignment(F);
  const exp = creditExposure(F);

  switch (state.stage) {
    case 'detected':
      return (
        <>
          <H headingRef={headingRef}>Do we need more supply, or is inventory already on its way?</H>
          <p>Shoppers couldn’t find a jacket in their size in {num(F.opening.unmatchedSessions)} sessions. Four matching jackets are live today.</p>
          <button className="primary" onClick={() => dispatch({ type: 'INVESTIGATE' })}>
            Investigate shortage
          </button>
          <p className="small muted">Checks demand, catalog, intake, season and owners before any offer.</p>
        </>
      );

    case 'investigating':
      return (
        <>
          <H headingRef={headingRef}>Investigating the shortage</H>
          <p role="status">{revealed} of 5 checks complete.</p>
          <p className="small muted">The recommendation appears once every check is complete.</p>
        </>
      );

    case 'ready':
    case 'held':
      if (readiness.kind === 'held') {
        return (
          <>
            <span className="tag tag-warn">Hold</span>
            <H headingRef={headingRef}>Hold outreach. Confirm when {readiness.units} jackets can go live.</H>
            <p>
              {readiness.units} matching jackets ({readiness.bySize.M} M, {readiness.bySize.L} L) are due for inspection tomorrow with no confirmed
              listing date. They could cover the low end of the projected campaign yield.
            </p>
            <div className="task" aria-label="Drafted operations request">
              <p className="task-label">Drafted request · Not sent</p>
              <p>{readiness.task}</p>
            </div>
            <p className="small muted">
              No external task is created. This is a temporary pause on uncertain supply, not a claim that {readiness.units} units satisfy{' '}
              {num(F.opening.unmatchedSessions)} sessions. Set intake back to 0 to continue.
            </p>
          </>
        );
      }
      if (readiness.kind === 'blocked') {
        return (
          <>
            <span className="tag tag-warn">Blocked</span>
            <H headingRef={headingRef}>Outreach blocked: evidence is missing.</H>
            <ul>
              {readiness.blockers.map((b) => (
                <li key={b.code}>
                  {b.missing} <strong>Owner: {b.team}.</strong>
                </li>
              ))}
            </ul>
          </>
        );
      }
      if (readiness.kind === 'no_campaign') {
        return (
          <>
            <span className="tag tag-warn">No campaign</span>
            <H headingRef={headingRef}>Recommend no campaign.</H>
            <ul>{readiness.failing.map((x) => <li key={x}>{x}</li>)}</ul>
          </>
        );
      }
      return (
        <>
          <span className="tag tag-ok">Recommendation</span>
          <H headingRef={headingRef}>{readiness.summary}</H>
          <Numbers
            items={[
              ['Matching units in intake', '0'],
              ['Eligible owners', num(audienceWaterfall(F).eligible)],
              ['Typical path', `${timeline(F).typicalDays} of ${F.season.sellingDaysRemaining} days`],
            ]}
          />
          <button className="primary" onClick={() => dispatch({ type: 'REVIEW_PLAN' })}>
            Review trade-in plan
          </button>
        </>
      );

    case 'review':
      return (
        <>
          <span className="tag">Proposal v{state.proposalVersion} · Manager review</span>
          <H headingRef={headingRef}>$10 trade-in bonus, capped at {F.offer.reservationCap} reservations</H>
          <Numbers
            items={[
              ['Forecast lift vs. doing nothing', signedUsd(fc.lift)],
              ['Cost of doing nothing', `${usd(fc.lift)} forgone`],
              ['Cap on extra credit', usd(exp.maxExtraCredit)],
              ['Downside (90 accepted, 55 sold)', signedUsd(fc.downsideLift)],
            ]}
          />
          <button className="primary" onClick={() => dispatch({ type: 'REQUEST_APPROVAL' })}>
            Request brand approval
          </button>
          <p className="small muted">Hands this exact proposal to a simulated brand reviewer. Nothing is sent.</p>
        </>
      );

    case 'pending': {
      const both = state.approvals.audience && state.approvals.offer;
      return (
        <>
          <H headingRef={headingRef}>Approve proposal v{state.proposalVersion}?</H>
          <p className="small">No one has been contacted. Confirm each part separately.</p>
          <label className="confirm">
            <input
              type="checkbox"
              checked={state.approvals.audience}
              onChange={(e) => dispatch({ type: 'SET_CONFIRMATION', field: 'audience', value: e.target.checked })}
            />
            <span>
              I confirm the audience: {num(asg.outreach)} contacted once, {num(asg.holdout)} held out, exclusions applied.
            </span>
          </label>
          <label className="confirm">
            <input
              type="checkbox"
              checked={state.approvals.offer}
              onChange={(e) => dispatch({ type: 'SET_CONFIRMATION', field: 'offer', value: e.target.checked })}
            />
            <span>
              I confirm the offer: $10 bonus, {F.offer.reservationCap} reservations, {F.offer.claimWindowDays}-day claims, up to {usd(exp.maxExtraCredit)} extra credit.
            </span>
          </label>
          <button className="primary" disabled={!both} aria-describedby={both ? undefined : 'approve-hint'} onClick={() => dispatch({ type: 'APPROVE' })}>
            Approve offer and audience
          </button>
          {!both && (
            <p id="approve-hint" className="small muted">
              Both confirmations are required.
            </p>
          )}
          <button className="secondary" onClick={() => dispatch({ type: 'RETURN_FOR_REVISION' })}>
            Return for revision
          </button>
        </>
      );
    }

    case 'approved': {
      const check = checkLaunch(F, state.intake, {
        approvedVersion: state.approvedVersion,
        proposalVersion: state.proposalVersion,
        sendCount: state.sendCount,
        reservations: 0,
      });
      return (
        <>
          <span className="tag tag-ok">Approved · v{state.approvedVersion}</span>
          <H headingRef={headingRef}>Signed-off plan, ready to launch</H>
          <ul className="checks">
            <li>
              <span className="tag tag-ok">OK</span> Matching units in intake: {state.intake}
            </li>
            <li>
              <span className="tag tag-ok">OK</span> Permissions snapshot current
            </li>
            <li>
              <span className="tag tag-ok">OK</span> Cap {F.offer.reservationCap}, 0 reserved
            </li>
            <li>
              <span className={`tag ${check.ok ? 'tag-ok' : 'tag-warn'}`}>{check.ok ? 'OK' : 'Fail'}</span> Approval covers v{state.proposalVersion}
            </li>
          </ul>
          <LaunchButton dispatch={dispatch} />
          <p className="small muted">Rechecks intake, permissions and cap, then records one simulated send. No email leaves this page.</p>
        </>
      );
    }

    case 'running':
      return (
        <>
          <span className="tag tag-ok">Running · Simulated</span>
          <H headingRef={headingRef}>
            {num(asg.outreach)} simulated emails · {num(asg.holdout)} held out
          </H>
          <Numbers
            items={[
              ['Reservations, day one', num(DAY_ONE.reservations)],
              ['Bonus reserved', usd(DAY_ONE.bonusReserved)],
              ['Duplicate · ineligible · opt-outs', `${DAY_ONE.duplicateContacts} · ${DAY_ONE.ineligibleSends} · ${DAY_ONE.optOuts}`],
            ]}
          />
          <button className="primary" onClick={() => dispatch({ type: 'SHOW_RESULTS' })}>
            View day 45 results
          </button>
          <p className="small muted">An explicit time jump. No real waiting.</p>
        </>
      );

    case 'measured': {
      const r = results(F);
      const rec = resultRecommendation(r.incrementalContribution);
      return (
        <>
          <span className="tag tag-ok">Day 45 · Measured</span>
          <H headingRef={headingRef}>{rec.headline}</H>
          <p>
            The offer earned an estimated <strong className="num">{usd(r.incrementalContribution)}</strong> more for the brand. We still need to check
            whether these sales displaced other jackets.
          </p>
          <Numbers
            items={[
              ['Per owner, outreach vs. holdout', `${usd(r.perOwnerOutreach, 2)} vs. ${usd(r.perOwnerHoldout, 2)}`],
              ['Accepted in outreach', num(r.outreach.accepted)],
              ['Archive fee revenue, incremental', usd(r.incrementalArchiveFees)],
            ]}
          />
        </>
      );
    }
  }
}

/** Guards against double-clicks visually; the reducer is the real guard. */
function LaunchButton({ dispatch }: { dispatch: (a: Action) => void }) {
  return (
    <button
      className="primary"
      onClick={(e) => {
        (e.currentTarget as HTMLButtonElement).disabled = true;
        dispatch({ type: 'LAUNCH' });
      }}
    >
      Launch simulated test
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

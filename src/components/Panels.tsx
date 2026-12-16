import { type ReactNode } from 'react';
import {
  type Plan,
  allocate,
  audienceWaterfall,
  channelCost,
  creditFor,
  demandSummary,
  downside,
  emailFor,
  forecastPlan,
  includedOffers,
  nextStepEffects,
  num,
  offerById,
  offerComparison,
  pct,
  qualificationSummary,
  recommendedOffer,
  signedUsd,
  simulateDay5,
  simulateResults,
  testSizeOptions,
  timeline,
  usd,
} from '../domain/calc';
import { FIXTURE as F, type OfferId } from '../domain/fixture';
import { RECOMMENDATION, monitorActivity } from '../domain/guards';
import type { Action, DemoState } from '../state/machine';
import { AudienceWaterfall, BLUE, HBars, Legend, ORANGE, ProjectionBar, SplitBar, WeeklyChart } from './Charts';

type Dispatch = (a: Action) => void;
const C = F.case;

function Finding({ n, title, children, id }: { n: number; title: string; children: ReactNode; id: string }) {
  return (
    <section className="finding" data-finding={id} aria-labelledby={`f-${id}`}>
      <h3 id={`f-${id}`}>
        <span className="finding-n" aria-hidden="true">{n}</span>
        {title}
      </h3>
      {children}
    </section>
  );
}

function Notes({ observed, assumed }: { observed: string[]; assumed: string[] }) {
  return (
    <div className="obs-grid small">
      <div>
        <h4>Observed</h4>
        <ul>{observed.map((o) => <li key={o}>{o}</li>)}</ul>
      </div>
      <div>
        <h4>Assumed</h4>
        <ul>{assumed.map((a) => <li key={a}>{a}</li>)}</ul>
      </div>
    </div>
  );
}

export function Stat({ value, label, sub }: { value: string; label: string; sub?: string }) {
  return (
    <div className="stat">
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
      {sub && <span className="stat-sub">{sub}</span>}
    </div>
  );
}

/* -------------------------------------------------------------- Investigation */

export function InvestigationPanel({ revealed }: { revealed: number }) {
  const d = demandSummary(F);
  const q = qualificationSummary(F);
  const aud = audienceWaterfall(F);
  const t = timeline(F);
  const o = C.opening;
  const weeks = [...C.demand.weeks, ...C.demand.projectionWeeks];
  return (
    <div className="findings">
      <p className="status-text" role="status">
        {revealed < 3 ? `Checking… ${revealed} of 3 complete` : 'All 3 checks complete'}
      </p>

      {revealed >= 1 && (
        <Finding n={1} id="demand" title="Demand is rising, and new supply has dried up">
          <div className="stat-row">
            <Stat value={num(o.unmatchedSessions)} label="sessions couldn’t find M or L" sub={`▲ ${d.changePct}% vs. prior 30 days`} />
            <Stat value={String(o.availableUnits)} label="jackets listed now" sub="2 in M, 2 in L" />
            <Stat value={`${o.medianDaysToSale} days`} label="median time to sale" sub={`${o.comparableSold} comparable jackets sold`} />
          </div>
          <WeeklyChart
            title="Unmatched sessions per week, sizes M and L"
            unit="unmatched sessions"
            labels={weeks}
            actual={C.demand.unmatchedSessions}
            projected={C.demand.projectedSessions}
            color={ORANGE}
            kind="line"
          />
          <WeeklyChart
            title="Matching jackets newly listed per week"
            unit="jackets listed"
            labels={weeks}
            actual={C.supply.newListings}
            projected={C.supply.projectedNewListings}
            color={BLUE}
            kind="columns"
            height={120}
          />
          <p>
            Over the next 6 weeks we project about <strong>{num(d.projectedSessions)} unmatched sessions</strong> and only{' '}
            <strong>{d.projectedSupply} new jackets</strong> from ordinary trade-ins. That leaves an estimated{' '}
            <strong>{d.unmetJackets} jackets of unmet demand</strong>.
          </p>
          <p>
            Timing works. {t.sellingDaysRemaining} selling days remain, and the trade-in path takes about {t.typicalDays} days. {C.season.note} We
            don’t expect seasonality to close the window.
          </p>
          <Notes
            observed={[
              `${num(o.sessionsBySize.M)} unmatched sessions in M, ${num(o.sessionsBySize.L)} in L.`,
              `New listings fell from ${d.supplyPrior4} to ${d.supplyLast4} over the last two 4-week periods.`,
            ]}
            assumed={[
              `${pct(C.demand.sessionToSaleRate)} of unmatched sessions would have bought, based on sizes that were in stock.`,
              'Sessions aren’t unique people. Time to sale counts sold jackets only.',
            ]}
          />
        </Finding>
      )}

      {revealed >= 2 && (
        <Finding n={2} id="qualification" title="We aren’t turning away much supply">
          <p>
            {q.submitted} matching jackets were traded in over the last {q.windowDays} days, and {q.accepted} passed inspection. Most of the{' '}
            {q.rejected} rejections were real damage.
          </p>
          <Legend items={[{ label: 'Cosmetic: could be relaxed', color: ORANGE }, { label: 'Real damage: keep the standard', color: BLUE }]} />
          <HBars
            title={`Why trade-ins were rejected, last ${q.windowDays} days`}
            unit="jackets"
            rows={q.reasons.map((r) => ({ label: r.label, value: r.count, color: r.cosmetic ? ORANGE : BLUE, note: r.cosmetic ? 'cosmetic' : 'damage' }))}
          />
          <p>
            Accepting the two cosmetic reasons would add about <strong>{q.recoverableThisSeason} jackets</strong> this season. That’s worth raising
            with Resale Ops, but it won’t close a gap of {d.unmetJackets}. The supply has to come from owners.
          </p>
        </Finding>
      )}

      {revealed >= 3 && (
        <Finding n={3} id="owners" title={`Alder Ridge can reach ${num(aud.eligible)} past buyers`}>
          <AudienceWaterfall start={aud.start} steps={aud.steps} eligible={aud.eligible} />
          <SplitBar
            label="How we’d use the eligible owners"
            parts={[
              { label: 'Available for the test', value: aud.available, color: ORANGE },
              { label: 'Holdout: no campaign message', value: aud.holdout, color: BLUE },
            ]}
          />
          <Notes
            observed={['Marketing permission is verified in the snapshot.', 'The holdout is picked at random, once, before anyone is contacted.']}
            assumed={['A past buyer still owns the jacket. Purchase history stands in for ownership.', 'Only aggregate counts reach Archive. No personal data leaves the brand.']}
          />
        </Finding>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------------- Plan */

const only = (id: 'email' | 'ads' | 'mail') => ({ email: id === 'email', ads: id === 'ads', mail: id === 'mail' });

export function PlanPanel({ state, dispatch }: { state: DemoState; dispatch: Dispatch }) {
  const plan = state.plan;
  const editable = state.stage === 'review';
  const compare = offerComparison(F, plan);
  const rec = recommendedOffer(F);
  const ids = includedOffers(plan);
  const fc = forecastPlan(F, plan);
  const down = downside(F, plan);
  const split = allocate(plan, plan.testSize);
  const sizes = testSizeOptions(F);
  const available = audienceWaterfall(F).available;

  return (
    <div className="plan">
      <p className="lede">
        <strong>{RECOMMENDATION}</strong> The agent suggests the ${offerById(F, rec).bonus} bonus by email, starting with half of the available owners.
      </p>
      {!editable && <p className="notice-inline small">This plan is with the brand. Return it for revision to change it.</p>}

      <section className="plan-step" aria-labelledby="offers-h">
        <h3 id="offers-h">1. Choose one or more offers</h3>
        <p className="small muted">
          Every accepted jacket already earns ${F.economics.standardCredit} in credit. The bonus is on top. Each forecast assumes that offer alone goes to{' '}
          {num(plan.testSize)} owners.
        </p>
        <div className="offer-grid">
          {compare.map((o) => {
            const on = plan.offers[o.id].included;
            return (
              <label key={o.id} className={`offer-card ${on ? 'on' : ''}`}>
                <span className="offer-top">
                  <input type="checkbox" checked={on} disabled={!editable} onChange={() => dispatch({ type: 'TOGGLE_OFFER', id: o.id })} />
                  <span className="offer-title">${o.bonus} bonus</span>
                  {o.id === rec && <span className="tag tag-accent">Recommended</span>}
                </span>
                <span className="offer-credit">${o.credit} total credit per jacket</span>
                <span className="offer-figs">
                  <span><b>{o.accepted}</b> jackets</span>
                  <span><b>{usd(o.campaignCost)}</b> cost</span>
                  <span><b>{signedUsd(o.lift)}</b> net</span>
                </span>
              </label>
            );
          })}
        </div>
        {ids.length > 1 && (
          <fieldset className="split" disabled={!editable}>
            <legend>Split the test audience</legend>
            {split.map((g) => (
              <label key={g.id} className="split-row">
                <span>${offerById(F, g.id).bonus} bonus</span>
                <input
                  type="range"
                  min={5}
                  max={100}
                  step={5}
                  value={plan.offers[g.id].weight}
                  aria-valuetext={`${Math.round(g.share * 100)}%, ${num(g.owners)} owners`}
                  onChange={(e) => dispatch({ type: 'SET_WEIGHT', id: g.id, weight: Number(e.target.value) })}
                />
                <span className="split-val">
                  {Math.round(g.share * 100)}% · {num(g.owners)}
                </span>
              </label>
            ))}
          </fieldset>
        )}
      </section>

      <section className="plan-step" aria-labelledby="channels-h">
        <h3 id="channels-h">2. Choose how to reach owners</h3>
        <div className="channel-list">
          {F.channels.map((c) => {
            const solo = forecastPlan(F, { ...plan, channels: only(c.id) });
            return (
              <label key={c.id} className={`channel ${plan.channels[c.id] ? 'on' : ''}`}>
                <input type="checkbox" checked={plan.channels[c.id]} disabled={!editable} onChange={() => dispatch({ type: 'TOGGLE_CHANNEL', id: c.id })} />
                <span>
                  <strong>{c.label}</strong> <span className="muted">· {usd(channelCost(F, only(c.id), plan.testSize))}</span>
                  <span className="small muted block">
                    {c.detail} On its own: {signedUsd(solo.lift)} net.
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </section>

      <section className="plan-step" aria-labelledby="size-h">
        <h3 id="size-h">3. Choose how big to start</h3>
        <div className="segmented" role="radiogroup" aria-labelledby="size-h">
          {sizes.map((s) => (
            <label key={s.owners} className={plan.testSize === s.owners ? 'on' : ''}>
              <input type="radio" name="test-size" checked={plan.testSize === s.owners} disabled={!editable} onChange={() => dispatch({ type: 'SET_TEST_SIZE', owners: s.owners })} />
              {num(s.owners)} owners
            </label>
          ))}
        </div>
        <p className="small muted">
          Out of {num(available)} available. Starting smaller limits risk. If the brand approves a larger maximum, you can go bigger after day 5 without
          asking again.
        </p>
      </section>

      <section className="plan-step" aria-labelledby="fc-h">
        <h3 id="fc-h">Forecast for this plan</h3>
        <table className="numbers">
          <thead>
            <tr>
              <th scope="col"><span className="sr-only">Measure</span></th>
              <th scope="col">No campaign</th>
              <th scope="col">This plan</th>
            </tr>
          </thead>
          <tbody>
            <tr><th scope="row">Owners</th><td>{num(plan.testSize)}</td><td>{num(plan.testSize)}</td></tr>
            <tr><th scope="row">Jackets accepted</th><td>{fc.baseline.accepted}</td><td>{fc.accepted}</td></tr>
            <tr><th scope="row">Jackets sold</th><td>{fc.baseline.sold}</td><td>{fc.sold}</td></tr>
            <tr><th scope="row">Bonus paid</th><td>$0</td><td>{usd(fc.bonusSpend)}</td></tr>
            <tr><th scope="row">Outreach cost</th><td>$0</td><td>{usd(fc.channelCost)}</td></tr>
            <tr className="total"><th scope="row">Brand contribution</th><td>{usd(fc.baseline.contribution)}</td><td>{usd(fc.contribution)}</td></tr>
          </tbody>
        </table>
        <p className="lift">
          Net benefit <strong>{signedUsd(fc.lift)}</strong>. Bonus spend is capped at {usd(fc.maxBonusSpend)}: sign-ups close at the limit.
        </p>
        <p className={`callout ${down.lift < 0 ? 'warn' : ''}`}>
          <strong>If jackets sell slower:</strong> with {down.sold} of {down.accepted} sold in the window, net benefit would be {signedUsd(down.lift)}.
        </p>
      </section>

      <section className="plan-step" aria-labelledby="email-h">
        <h3 id="email-h">4. Review the message{ids.length > 1 ? 's' : ''}</h3>
        {ids.length === 0 && <p className="muted">Choose an offer to see its message.</p>}
        {ids.map((id) => (
          <EmailEditor key={id} id={id} plan={plan} editable={editable} dispatch={dispatch} />
        ))}
      </section>
    </div>
  );
}

function EmailEditor({ id, plan, editable, dispatch }: { id: OfferId; plan: Plan; editable: boolean; dispatch: Dispatch }) {
  const copy = emailFor(F, plan, id);
  const edited = Boolean(plan.emails[id]);
  const bonus = offerById(F, id).bonus;
  return (
    <div className="email-edit">
      <div className="email-edit-head">
        <strong>${bonus} bonus email</strong>
        {edited && <span className="tag">Edited</span>}
        {edited && editable && (
          <button className="link-button small" onClick={() => dispatch({ type: 'RESET_EMAIL', id })}>
            Restore draft
          </button>
        )}
      </div>
      <label className="field">
        <span>Subject</span>
        <input type="text" value={copy.subject} disabled={!editable} onChange={(e) => dispatch({ type: 'EDIT_EMAIL', id, copy: { ...copy, subject: e.target.value } })} />
      </label>
      <label className="field">
        <span>Message</span>
        <textarea rows={4} value={copy.body} disabled={!editable} onChange={(e) => dispatch({ type: 'EDIT_EMAIL', id, copy: { ...copy, body: e.target.value } })} />
      </label>
      <p className="small muted">The sent email adds a “Check eligibility” button and an unsubscribe link.</p>
    </div>
  );
}

/* ------------------------------------------------------------------- Approval */

export function ApprovalPanel({ state }: { state: DemoState }) {
  const plan = state.plan;
  const aud = audienceWaterfall(F);
  const ids = includedOffers(plan);
  const split = allocate(plan, plan.testSize);
  const max = state.approvedMax ?? state.reviewerMax;
  const atMax = forecastPlan(F, plan, Math.max(plan.testSize, max));
  const channels = F.channels.filter((c) => plan.channels[c.id]).map((c) => c.label.toLowerCase());
  return (
    <div className="approval">
      <p className="muted">
        Proposal v{state.proposalVersion} for Alder Ridge. Shown to a simulated brand reviewer. No one has been contacted.
      </p>
      <dl className="summary-grid">
        <div>
          <dt>Offer</dt>
          <dd>
            {split.map((g) => (
              <span key={g.id} className="block">
                ${offerById(F, g.id).bonus} bonus, ${creditFor(F, offerById(F, g.id))} total credit{ids.length > 1 ? `, to ${Math.round(g.share * 100)}% of the test` : ''}
              </span>
            ))}
          </dd>
        </div>
        <div>
          <dt>Channels</dt>
          <dd>{channels.join(', ').replace(/^./, (c) => c.toUpperCase())}. One message per owner.</dd>
        </div>
        <div>
          <dt>Who</dt>
          <dd>
            Start with {num(plan.testSize)} of {num(aud.eligible)} eligible past buyers, up to {num(max)}. {num(aud.holdout)} are held out for comparison.
          </dd>
        </div>
        <div>
          <dt>Budget at {num(Math.max(plan.testSize, max))} owners</dt>
          <dd>
            Up to {usd(atMax.maxBonusSpend)} in bonus credit and {usd(atMax.channelCost)} in outreach.
          </dd>
        </div>
        <div>
          <dt>Timing</dt>
          <dd>Sign-ups close after {F.economics.claimWindowDays} days or at the limit. Everyone who signed up keeps their bonus.</dd>
        </div>
        <div>
          <dt>Excluded</dt>
          <dd>Owners who returned the jacket, have no marketing permission or were contacted in the last 14 days.</dd>
        </div>
      </dl>
      <h3>Message{ids.length > 1 ? 's' : ''}</h3>
      <div className="email-previews">
        {ids.map((id) => {
          const e = emailFor(F, plan, id);
          return (
            <figure key={id} className="email" aria-label={`$${offerById(F, id).bonus} bonus email preview`}>
              <figcaption>${offerById(F, id).bonus} bonus · Preview · Not sent</figcaption>
              <p className="email-subject">{e.subject}</p>
              <p>{e.body}</p>
              <span className="email-cta" aria-hidden="true">Check eligibility</span>
              <p className="email-foot">You’re receiving this because you bought from Alder Ridge. Unsubscribe.</p>
            </figure>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- Test: day 5 */

export function testSnapshot(state: DemoState) {
  const run = state.run!;
  const s = simulateDay5(F, state.plan, run);
  const fc = forecastPlan(F, state.plan, run.initialOwners);
  const effects = nextStepEffects(F, state.plan, run, state.approvedMax ?? run.initialOwners);
  return { run, s, fc, effects };
}

export function TestPanel({ state, dispatch }: { state: DemoState; dispatch: Dispatch }) {
  const { run, s, fc, effects } = testSnapshot(state);
  const m = monitorActivity({
    signups: s.signups,
    signupLimit: fc.groups.reduce((a, g) => a + g.signupLimit, 0),
    bonusCommitted: s.perOffer.reduce((a, p) => a + p.signups * p.bonus, 0),
    maxBonusSpend: fc.maxBonusSpend,
    duplicateContacts: s.duplicateContacts,
    ineligibleSends: s.ineligibleSends,
    unsubscribed: s.unsubscribed,
    contactsAfterUnsubscribe: 0,
  });
  const multi = s.perOffer.length > 1;
  const canExpand = effects.remaining > 0 && run.expandedOwners === 0 && state.stage === 'running';
  const canRemind = !run.reminded && state.stage === 'running';
  return (
    <div className="test">
      <p className="lede">
        In 5 days, {num(s.delivered)} owners got the email. <strong>{num(s.signups)} signed up</strong> to trade in a jacket and {num(s.shipped)} have
        shipped one. {num(s.accepted)} jackets have already passed inspection.
      </p>
      <div className="two-col">
        <HBars
          title="Reach"
          unit="owners"
          rows={[
            { label: 'Delivered', value: s.delivered, color: ORANGE },
            { label: `Opened (${pct(s.openRate)})`, value: s.opened, color: ORANGE },
            { label: `Clicked (${pct(s.clickRate, 1)})`, value: s.clicked, color: ORANGE },
          ]}
        />
        <HBars
          title="Response"
          unit="owners"
          rows={[
            { label: 'Signed up', value: s.signups, color: ORANGE },
            { label: 'Shipped a jacket', value: s.shipped, color: ORANGE },
            { label: 'Passed inspection', value: s.accepted, color: ORANGE },
          ]}
        />
      </div>
      <ProjectionBar soFar={s.accepted} low={s.projectedLow} high={s.projectedHigh} forecast={fc.accepted} max={Math.max(s.projectedHigh, fc.accepted)} />
      <p>
        At this pace we expect <strong>{s.projectedLow}–{s.projectedHigh} jackets</strong> by day 45, against a plan of {fc.accepted}. The holdout has traded in{' '}
        {s.holdoutAccepted} so far, as usual.
      </p>
      {multi && (
        <table className="numbers">
          <thead>
            <tr>
              <th scope="col">Offer</th>
              <th scope="col">Delivered</th>
              <th scope="col">Clicked</th>
              <th scope="col">Signed up</th>
              <th scope="col">Sign-up rate</th>
            </tr>
          </thead>
          <tbody>
            {s.perOffer.map((p) => (
              <tr key={p.id}>
                <th scope="row">${p.bonus} bonus</th>
                <td>{num(p.delivered)}</td>
                <td>{num(p.clicked)}</td>
                <td>{num(p.signups)}</td>
                <td>{pct(p.signups / p.delivered, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h3>Suggested next steps</h3>
      <div className="next-steps">
        <div className="card">
          <strong>Go bigger</strong>
          {canExpand ? (
            <>
              <p className="small">
                Email the other {num(effects.remaining)} owners the brand approved. About {effects.expandAdds} more jackets by day 45.
              </p>
              <button className="secondary" onClick={() => dispatch({ type: 'EXPAND' })}>
                Expand to {num(effects.remaining)} more owners
              </button>
            </>
          ) : (
            <p className="small muted">
              {run.expandedOwners > 0
                ? `Expanded to ${num(run.expandedOwners)} more owners.`
                : effects.remaining > 0
                  ? 'Not expanded.'
                  : 'The test already reaches everyone the brand approved.'}
            </p>
          )}
        </div>
        <div className="card">
          <strong>Send a reminder</strong>
          {canRemind ? (
            <>
              <p className="small">
                {num(s.openedNotSignedUp)} owners opened the email but haven’t signed up. One reminder should add about {effects.remindAdds} jackets.
              </p>
              <button className="secondary" onClick={() => dispatch({ type: 'REMIND' })}>
                Send one reminder
              </button>
            </>
          ) : (
            <p className="small muted">{run.reminded ? 'Reminder sent to owners who opened but didn’t sign up.' : 'No reminder sent.'}</p>
          )}
        </div>
      </div>

      <h3>Safeguards</h3>
      <ul className="checks small">
        {m.safeguards.map((g) => (
          <li key={g.label}>
            <span className={`tag ${g.ok ? 'tag-ok' : 'tag-warn'}`}>{g.ok ? 'OK' : 'Paused'}</span> <strong>{g.label}.</strong> {g.detail}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* -------------------------------------------------------------------- Results */

export function ResultsPanel({ state }: { state: DemoState }) {
  const r = simulateResults(F, state.plan, state.run!);
  const multi = r.groups.length > 1;
  const factor = Number.isInteger(r.factor) ? String(r.factor) : r.factor.toFixed(2);
  return (
    <div className="results">
      <div className="stat-row">
        <Stat value={signedUsd(r.incrementalContribution)} label="more for the brand than without the campaign" />
        <Stat value={num(r.accepted)} label="jackets added to inventory" sub={`${num(r.sold)} sold, ${num(r.unsold)} still listed`} />
        <Stat value={`${usd(r.perOwnerOutreach, 2)} vs. ${usd(r.perOwnerHoldout, 2)}`} label="contribution per owner" sub="campaign vs. holdout" />
      </div>
      <div className="two-col">
        <div className="card">
          <h3>Campaign compared with holdout</h3>
          <table className="numbers">
            <thead>
              <tr>
                <th scope="col"><span className="sr-only">Measure</span></th>
                {r.groups.map((g) => <th key={g.id} scope="col">{multi ? `$${g.bonus} bonus` : 'Campaign'}</th>)}
                <th scope="col">Holdout</th>
              </tr>
            </thead>
            <tbody>
              <tr><th scope="row">Owners</th>{r.groups.map((g) => <td key={g.id}>{num(g.owners)}</td>)}<td>{num(r.holdout.owners)}</td></tr>
              <tr><th scope="row">Jackets accepted</th>{r.groups.map((g) => <td key={g.id}>{g.accepted}</td>)}<td>{r.holdout.accepted}</td></tr>
              <tr><th scope="row">Jackets sold</th>{r.groups.map((g) => <td key={g.id}>{g.sold}</td>)}<td>{r.holdout.sold}</td></tr>
              <tr><th scope="row">Contribution</th>{r.groups.map((g) => <td key={g.id}>{usd(g.net)}</td>)}<td>{usd(r.holdout.contribution)}</td></tr>
              <tr className="total"><th scope="row">Per owner</th>{r.groups.map((g) => <td key={g.id}>{usd(g.perOwner, 2)}</td>)}<td>{usd(r.perOwnerHoldout, 2)}</td></tr>
            </tbody>
          </table>
          <p className="small muted">Campaign contribution is after bonus and outreach costs.</p>
        </div>
        <div className="card">
          <h3>How we got to {signedUsd(r.incrementalContribution)}</h3>
          <p className="small">
            The campaign reached {factor} times as many owners as the holdout, so we scale the holdout up to compare like with like:{' '}
            {usd(r.outreachContribution)} − {factor} × {usd(r.holdout.contribution)}.
          </p>
          <dl className="kv">
            <div><dt>Extra jackets accepted</dt><dd>{num(r.incrementalAccepted)}</dd></div>
            <div><dt>Extra jackets sold</dt><dd>{num(r.incrementalSales)}</dd></div>
            <div><dt>Archive fee revenue from those sales</dt><dd>{usd(r.incrementalArchiveFees)}</dd></div>
          </dl>
          <p className="small muted">
            Archive’s fees are revenue before Archive’s costs. They’re already taken out of the brand’s contribution, so they aren’t added to it.
          </p>
        </div>
      </div>
      <div className="stat-row">
        <Stat value={num(r.signups)} label="owners signed up" sub={`${num(r.expiredSignups)} never shipped; their spots expired`} />
        <Stat value={usd(r.bonusIssued)} label="bonus credit paid" />
        <Stat value={`${r.medianDaysClaimToListing} days`} label="median from sign-up to listing" />
        <Stat value={`${r.managerMinutes} min`} label="manager time" sub={`vs. about ${r.manualBaselineMinutes} min by hand (illustrative)`} />
      </div>
      <ul className="small muted">
        <li>No statistical significance is claimed. The test measures the message and the bonus together.</li>
        <li>Still to check: whether these sales took buyers away from other jackets.</li>
      </ul>
    </div>
  );
}

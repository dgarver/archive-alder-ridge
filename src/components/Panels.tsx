import {
  acceptanceRange,
  assignment,
  audienceWaterfall,
  creditExposure,
  forecast,
  num,
  results,
  signedUsd,
  usd,
  type ContributionBreakdown,
} from '../domain/calc';
import { FIXTURE as F, INTAKE_CHOICES, type IntakeChoice } from '../domain/fixture';
import { buildFindings, type Finding } from '../domain/findings';
import { monitorActivity, READY_SUMMARY } from '../domain/guards';
import type { DemoState } from '../state/machine';

/* ---------------------------------------------------------------- Opportunity */

export function OpportunityPanel() {
  const o = F.opening;
  return (
    <section aria-labelledby="opp-h">
      <h2 id="opp-h" className="panel-title">
        What the storefront shows
      </h2>
      <dl className="definitions">
        <div>
          <dt>
            <span className="num">{num(o.unmatchedSessions)}</span> unmatched high-intent sessions
          </dt>
          <dd>
            Last {o.windowDays} days. A session counts once if the shopper repeated a size-specific search or requested a restock
            and found no matching item. These are neither unique people nor guaranteed sales.
          </dd>
        </div>
        <div>
          <dt>
            <span className="num">{o.availableUnits}</span> matching units available now
          </dt>
          <dd>
            {o.availableBySize.M} in M and {o.availableBySize.L} in L. Today’s snapshot can differ from what earlier shoppers saw.
          </dd>
        </div>
        <div>
          <dt>
            <span className="num">{o.medianDaysToSale} days</span> median time to sale
          </dt>
          <dd>
            Among {o.comparableSold} comparable jackets sold in the same {o.windowDays} days. This excludes unsold stock.
          </dd>
        </div>
      </dl>
      <p className="muted">Forecasts stay hidden until the agent has checked the alternative explanations.</p>
    </section>
  );
}

/* -------------------------------------------------------------- Investigation */

export function InvestigationPanel({
  state,
  revealed,
  onIntake,
}: {
  state: DemoState;
  revealed: number;
  onIntake: (v: IntakeChoice) => void;
}) {
  const findings = buildFindings(F, state.intake);
  const locked = state.sendCount > 0;
  return (
    <section aria-labelledby="inv-h">
      <div className="panel-head">
        <h2 id="inv-h" className="panel-title">
          Completed checks
        </h2>
        <p className="status-text" role="status">
          {revealed < findings.length ? `${revealed} of ${findings.length} checks complete` : `All ${findings.length} checks complete`}
        </p>
      </div>
      <ol className="evidence">
        {findings.slice(0, revealed).map((f) => (
          <li key={f.id} className={`evidence-row status-${f.status}`} data-finding={f.id}>
            <EvidenceRow finding={f} />
            {f.id === 'intake' && (
              <IntakeSelector value={state.intake} locked={locked} onChange={onIntake} />
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function EvidenceRow({ finding: f }: { finding: Finding }) {
  return (
    <details>
      <summary>
        <span className="evidence-q">{f.question}</span>
        <span className={`tag ${f.status === 'clear' ? 'tag-ok' : 'tag-warn'}`}>{f.status === 'clear' ? 'Checked' : 'Needs attention'}</span>
        <span className="evidence-impl">{f.implication}</span>
      </summary>
      <dl className="evidence-detail">
        <div>
          <dt>Source</dt>
          <dd>{f.source}</dd>
        </div>
        <div>
          <dt>Time window</dt>
          <dd>{f.window}</dd>
        </div>
        <div>
          <dt>Observed</dt>
          <dd>{f.observed}</dd>
        </div>
        <div>
          <dt>Implication</dt>
          <dd>{f.implication}</dd>
        </div>
      </dl>
      <div className="obs-grid">
        <div>
          <h4>Observations</h4>
          <ul>{f.observations.map((o) => <li key={o}>{o}</li>)}</ul>
        </div>
        <div>
          <h4>Assumptions</h4>
          {f.assumptions.length ? <ul>{f.assumptions.map((a) => <li key={a}>{a}</li>)}</ul> : <p className="muted">None for this check.</p>}
        </div>
      </div>
    </details>
  );
}

function IntakeSelector({ value, locked, onChange }: { value: IntakeChoice; locked: boolean; onChange: (v: IntakeChoice) => void }) {
  return (
    <fieldset className="demo-input" disabled={locked}>
      <legend>Demo input · Matching units in intake</legend>
      <div className="segmented">
        {INTAKE_CHOICES.map((c) => (
          <label key={c} className={value === c ? 'on' : ''}>
            <input type="radio" name="intake" value={c} checked={value === c} onChange={() => onChange(c)} />
            {c}
          </label>
        ))}
      </div>
      <span className="muted small">{locked ? 'Locked after launch.' : 'Changes this one fact in the intake manifest.'}</span>
    </fieldset>
  );
}

/* ----------------------------------------------------------------------- Plan */

export function ForecastTable({
  a,
  b,
  aLabel,
  bLabel,
  owners,
  footer,
}: {
  a: ContributionBreakdown;
  b: ContributionBreakdown;
  aLabel: string;
  bLabel: string;
  owners: [number, number];
  footer?: [string, string, string];
}) {
  const rows: [string, (x: ContributionBreakdown, i: number) => string][] = [
    ['Assigned owners', (_, i) => num(owners[i])],
    ['Accepted', (x) => num(x.accepted)],
    ['Sold, net of returns', (x) => num(x.sold)],
    ['Unsold', (x) => num(x.unsold)],
    ['Credit per accepted unit', (x) => usd(x.creditPerAccepted)],
    ['Fixed campaign cost', (x) => usd(x.campaignCost)],
  ];
  return (
    <table className="numbers">
      <thead>
        <tr>
          <th scope="col"><span className="sr-only">Measure</span></th>
          <th scope="col">{aLabel}</th>
          <th scope="col">{bLabel}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, fn]) => (
          <tr key={label}>
            <th scope="row">{label}</th>
            <td>{fn(a, 0)}</td>
            <td>{fn(b, 1)}</td>
          </tr>
        ))}
        <tr className="total">
          <th scope="row">Brand contribution</th>
          <td>{usd(a.contribution)}</td>
          <td>{usd(b.contribution)}</td>
        </tr>
        {footer && (
          <tr className="total">
            <th scope="row">{footer[0]}</th>
            <td>{footer[1]}</td>
            <td>{footer[2]}</td>
          </tr>
        )}
      </tbody>
    </table>
  );
}

export function PlanPanel() {
  const fc = forecast(F);
  const range = acceptanceRange(F);
  const exp = creditExposure(F);
  const asg = assignment(F);
  const pct = (r: number) => `${(r * 100).toFixed(2).replace(/0$/, '')}%`;
  return (
    <section aria-labelledby="plan-h">
      <h2 id="plan-h" className="panel-title">
        Trade-in plan · proposal
      </h2>
      <p className="lede">{READY_SUMMARY}</p>

      <div className="plan-grid">
        <div className="card offer">
          <h3>The offer</h3>
          <p className="big num">
            {usd(F.offer.standardCredit)} + {usd(F.offer.bonus)} bonus
          </p>
          <p>
            For an accepted qualifying jacket with a reservation. {F.offer.reservationCap} reservations for {F.offer.claimWindowDays} days,
            first come, first served. One contact and one jacket per owner.
          </p>
          <p className="cap">
            <strong>Cap:</strong> {usd(exp.maxExtraCredit)} maximum extra credit. {usd(exp.maxTotalCredit)} maximum total credit on {F.offer.reservationCap}{' '}
            acceptances. Handling and outreach cost extra.
          </p>
        </div>
        <div className="card">
          <h3>Forecast for {num(asg.outreach)} owners</h3>
          <ForecastTable a={fc.noAction} b={fc.outreach} aLabel="No action" bLabel="$10 bonus" owners={[fc.owners, fc.owners]} />
          <p className="lift">
            Forecast lift <strong className="num">{signedUsd(fc.lift)}</strong>. Doing nothing forgoes this.
          </p>
        </div>
      </div>

      <p className="small muted">
        Forecast {range.low}–{range.high} accepted jackets: an assumed {pct(F.offer.acceptanceRateLow)}–{pct(F.offer.acceptanceRateHigh)} acceptance
        rate applied to {num(asg.outreach)} owners, rounded and capped. These are gross units. The base case of {fc.outreach.accepted} is used for
        economics. Conversion and sell-through are assumptions to test.
      </p>

      <div className="callout warn">
        <strong>Downside.</strong> If {fc.downside.accepted} accept but only {fc.downside.sold} sell, brand contribution is {usd(fc.downside.contribution)},{' '}
        <span className="num">{signedUsd(fc.downsideLift)}</span> against doing nothing. The campaign would underperform ordinary trade-in.
      </div>

      <details className="section">
        <summary>Audience</summary>
        <AudienceDetail />
      </details>
      <details className="section">
        <summary>Email preview</summary>
        <EmailPreview />
      </details>
      <details className="section">
        <summary>How this was calculated</summary>
        <Calculation />
      </details>
    </section>
  );
}

export function AudienceDetail() {
  const aud = audienceWaterfall(F);
  const asg = assignment(F);
  return (
    <div className="detail-body">
      <table className="numbers compact">
        <tbody>
          <tr>
            <th scope="row">Distinct matching past buyers</th>
            <td>{num(aud.start)}</td>
          </tr>
          {aud.steps.map((s) => (
            <tr key={s.label}>
              <th scope="row">− {s.label}</th>
              <td>−{num(s.removed)}</td>
            </tr>
          ))}
          <tr className="total">
            <th scope="row">Eligible owners</th>
            <td>{num(aud.eligible)}</td>
          </tr>
          <tr>
            <th scope="row">Outreach (email + bonus)</th>
            <td>{num(asg.outreach)}</td>
          </tr>
          <tr>
            <th scope="row">Holdout (no campaign email)</th>
            <td>{num(asg.holdout)}</td>
          </tr>
        </tbody>
      </table>
      <ul className="small">
        <li>Exclusions applied in order. Purchase history is a proxy for ownership.</li>
        <li>Owners are randomly assigned once, before contact, with frozen seed {asg.seed}. Holdout keeps ordinary trade-in access.</li>
        <li>Only aggregate counts reach Archive. No personal data is in this demo.</li>
      </ul>
    </div>
  );
}

export function EmailPreview() {
  return (
    <figure className="email" aria-label="Email preview, not sent">
      <figcaption>Preview · Not sent · Noninteractive</figcaption>
      <p className="email-subject">
        <span className="muted">Subject</span> Give your insulated jacket another season
      </p>
      <p>
        Still have your Alder Ridge insulated jacket in M or L? Reserve a spot this week and earn $40 in store credit if your jacket passes
        inspection. That includes a $10 bonus. We have 110 spots, one per person. Check eligibility and condition requirements before
        shipping.
      </p>
      <span className="email-cta" aria-hidden="true">
        Check eligibility
      </span>
      <p className="email-foot">You’re receiving this because you bought from Alder Ridge. Unsubscribe.</p>
    </figure>
  );
}

function Calculation() {
  const fc = forecast(F);
  const e = F.economics;
  const line = (label: string, c: ContributionBreakdown) =>
    `${label}: ${c.sold} × ${e.pricePerSale * (1 - e.archiveFeeRate)} − ${c.accepted} × (${c.creditPerAccepted} + ${e.handlingPerAccepted}) − ${c.unsold} × ${e.carryingPerUnsold} − ${c.campaignCost} = ${usd(c.contribution)}`;
  return (
    <div className="detail-body">
      <pre className="formula">
        {`brand contribution = sold × (price − ${e.archiveFeeRate * 100}% Archive fee)
                     − accepted × (credit + handling)
                     − unsold × carrying − campaign cost

${line('No action', fc.noAction)}
${line('$10 bonus', fc.outreach)}
${line('Downside ', fc.downside)}

forecast lift = ${usd(fc.outreach.contribution)} − ${usd(fc.noAction.contribution)} = ${signedUsd(fc.lift)}
downside lift = ${usd(fc.downside.contribution)} − ${usd(fc.noAction.contribution)} = ${signedUsd(fc.downsideLift)}`}
      </pre>
      <ul className="small">
        <li>
          {usd(e.pricePerSale)} per net sale, {e.archiveFeeRate * 100}% Archive fee per sale, {usd(e.handlingPerAccepted)} per accepted unit for intake, processing
          and expected return handling, {usd(e.carryingPerUnsold)} per unsold unit for carrying.
        </li>
        <li>Credit is expensed at face value. Unsold items get zero residual proceeds in this window. Fixed platform fees common to both are excluded.</li>
        <li>All amounts USD. Rates, costs and outcomes are illustrative, not Archive performance.</li>
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------- Approval */

export function ApprovalPanel({ state }: { state: DemoState }) {
  const aud = audienceWaterfall(F);
  const asg = assignment(F);
  const exp = creditExposure(F);
  return (
    <section aria-labelledby="appr-h">
      <h2 id="appr-h" className="panel-title">
        Proposal v{state.proposalVersion} for Alder Ridge approval
      </h2>
      <p className="muted">Fixed for this demo. Shown to a simulated brand reviewer. No one has been contacted.</p>
      <div className="plan-grid">
        <div className="card">
          <h3>Copy</h3>
          <EmailPreview />
        </div>
        <div className="card">
          <h3>Audience exclusions</h3>
          <p>
            {num(aud.start)} past buyers, less {aud.steps.map((s) => `${num(s.removed)} ${s.label.toLowerCase()}`).join(', ')} ={' '}
            <strong>{num(aud.eligible)} eligible</strong>.
          </p>
          <h3>Holdout</h3>
          <p>
            {num(asg.outreach)} receive one email. {num(asg.holdout)} are held out with ordinary trade-in access and no campaign email.
          </p>
          <h3>Credit exposure</h3>
          <p>
            Up to {usd(exp.maxExtraCredit)} extra credit, {usd(exp.maxTotalCredit)} total credit on {F.offer.reservationCap} acceptances.
          </p>
          <h3>Expiration</h3>
          <p>
            New claims close after {F.offer.claimWindowDays} days or at {F.offer.reservationCap} reservations, whichever comes first. Bonus is
            reserved at claim and honored through intake.
          </p>
        </div>
      </div>
    </section>
  );
}

/* ----------------------------------------------------------------- Monitoring */

export const DAY_ONE = {
  reservations: F.dayOne.reservations,
  bonusReserved: F.dayOne.reservations * F.offer.bonus,
  duplicateContacts: F.dayOne.duplicateContacts,
  ineligibleSends: F.dayOne.ineligibleSends,
  optOuts: F.dayOne.optOuts,
  contactsAfterOptOut: F.dayOne.contactsAfterOptOut,
};

export function MonitoringPanel() {
  const m = monitorActivity(F, DAY_ONE);
  return (
    <section aria-labelledby="mon-h">
      <h2 id="mon-h" className="panel-title">
        Day-one snapshot · simulated
      </h2>
      <div className="stat-row">
        <Stat value={num(DAY_ONE.reservations)} label="reservations" />
        <Stat value={usd(DAY_ONE.bonusReserved)} label="bonus reserved" />
        <Stat value={num(DAY_ONE.duplicateContacts)} label="duplicate contacts" />
        <Stat value={num(DAY_ONE.ineligibleSends)} label="ineligible sends" />
        <Stat value={num(DAY_ONE.optOuts)} label="opt-outs" />
      </div>
      <h3>Daily safeguards</h3>
      <ul className="checks">
        {m.safeguards.map((g) => (
          <li key={g.label}>
            <span className={`tag ${g.ok ? 'tag-ok' : 'tag-warn'}`}>{g.ok ? 'OK' : 'Paused'}</span>
            <strong>{g.label}.</strong> {g.detail}
          </li>
        ))}
      </ul>
      <p className="small muted">
        Any excess spend, duplicate or ineligible contact, or contact after opt-out pauses further activity and flags it for review. New opt-outs
        are suppressed immediately.
      </p>
      <div className="callout">
        <strong>Weekly tracking.</strong> Accepted units per owner in each group, days from claim to listing and manager time spent.
      </div>
    </section>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="stat">
      <span className="num">{value}</span>
      <span>{label}</span>
    </div>
  );
}

/* -------------------------------------------------------------------- Results */

export function ResultsPanel() {
  const r = results(F);
  return (
    <section aria-labelledby="res-h">
      <h2 id="res-h" className="panel-title">
        Day 45 · outreach compared with holdout
      </h2>
      <div className="plan-grid">
        <div className="card">
          <ForecastTable
            a={r.outreach}
            b={r.holdout}
            aLabel="Outreach"
            bLabel="Holdout"
            owners={[r.owners.outreach, r.owners.holdout]}
            footer={['Contribution per owner', usd(r.perOwnerOutreach, 2), usd(r.perOwnerHoldout, 2)]}
          />
          <p className="small">
            Lift per assigned owner: <span className="num">{usd(r.liftPerOwner, 4)}</span>, calculated before rounding.
          </p>
        </div>
        <div className="card">
          <h3>Incremental result</h3>
          <p className="big num">{signedUsd(r.incrementalContribution)}</p>
          <p className="small">
            Brand contribution: {usd(r.outreach.contribution)} − {r.factor} × {usd(r.holdout.contribution)}. The outreach group is {r.factor === 4 ? 'four' : r.factor}{' '}
            times larger than the holdout, so the holdout is scaled by {r.factor}.
          </p>
          <dl className="kv">
            <div>
              <dt>Incremental accepted jackets</dt>
              <dd>{num(r.outreach.accepted)} − {r.factor} × {num(r.holdout.accepted)} = {num(r.incrementalAccepted)}</dd>
            </div>
            <div>
              <dt>Incremental net sales</dt>
              <dd>{num(r.outreach.sold)} − {r.factor} × {num(r.holdout.sold)} = {num(r.incrementalSales)}</dd>
            </div>
            <div>
              <dt>Incremental Archive fee revenue</dt>
              <dd>
                {num(r.incrementalSales)} × {usd(r.feePerSale)} = {usd(r.incrementalArchiveFees)}
              </dd>
            </div>
          </dl>
          <p className="small muted">
            The {usd(r.incrementalArchiveFees)} is Archive’s fee revenue before Archive costs. It is already deducted from brand contribution and is not
            added to brand profit.
          </p>
        </div>
      </div>
      <div className="stat-row">
        <Stat value={num(r.reservations)} label="reservations" />
        <Stat value={num(r.outreach.accepted)} label="accepted in outreach" />
        <Stat value={usd(r.bonusIssued)} label="bonus issued" />
        <Stat value={`${r.medianDaysClaimToListing} days`} label="median claim to listing" />
        <Stat value={`${r.managerMinutes} min`} label={`manager time vs ${r.manualBaselineMinutes} manual`} />
      </div>
      <ul className="small">
        <li>{num(r.expiredReservations)} unused reservations have expired.</li>
        <li>Time savings are illustrative.</li>
        <li>No statistical significance is claimed. The test measures the combined effect of the email and the bonus.</li>
        <li>Still to check: whether these sales displaced other jackets.</li>
      </ul>
    </section>
  );
}

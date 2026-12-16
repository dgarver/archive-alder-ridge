import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
  type Plan,
  SIZE_PRESETS,
  allocate,
  audienceFor,
  availableFor,
  channelCost,
  demandFor,
  downside,
  emailFor,
  emailItems,
  forecastPlan,
  includedOffers,
  itemAudience,
  itemDemand,
  itemSeries,
  itemTiming,
  itemsFor,
  nextStepEffects,
  num,
  offerById,
  offerComparison,
  pct,
  qualificationFor,
  recommendedOffer,
  signedUsd,
  simulateDay5,
  simulateResults,
  standardCredit,
  testSizeOf,
  usd,
} from '../domain/calc';
import { FIXTURE as F, type OfferId } from '../domain/fixture';
import { RECOMMENDATION, monitorActivity } from '../domain/guards';
import type { Action, DemoState } from '../state/machine';
import { AudienceWaterfall, BLUE, HBars, Legend, ORANGE, ProjectionBar, SLATE, Sparkline, SplitBar, StackedWeekly, WeeklyChart } from './Charts';

type Dispatch = (a: Action) => void;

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

const plural = (n: number, one: string, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;

/* -------------------------------------------------------------- Investigation */

export function InvestigationPanel({ revealed, items: ids }: { revealed: number; items: string[] }) {
  if (!ids.length) {
    return <p className="callout">No items are selected. Choose items with the filter above, or go back to the opportunities.</p>;
  }
  const d = demandFor(F, ids);
  const q = qualificationFor(F, ids);
  const aud = audienceFor(F, ids);
  const items = itemsFor(F, ids);
  const weeks = [...F.weeks, ...F.projectionWeeks];
  const fits = items.length - d.offSeason.length;
  const rising = d.changePct >= 10 && d.supplyLast4 <= d.supplyPrior4;
  return (
    <div className="findings">
      <p className="status-text" role="status">
        {revealed < 3 ? `Checking… ${revealed} of 3 complete` : `All 3 checks complete for ${plural(items.length, 'item')}`}
      </p>

      {revealed >= 1 && (
        <Finding n={1} id="demand" title={rising ? 'Demand is rising, and new supply is drying up' : 'Demand still outpaces supply'}>
          <div className="stat-row">
            <Stat value={num(d.last30)} label="sessions couldn’t find their size, 30 days" sub={`${d.changePct >= 0 ? '▲' : '▼'} ${Math.abs(d.changePct)}% vs. prior 30 days`} />
            <Stat value={num(d.listedNow)} label="listed now" sub={`across ${plural(items.length, 'item')}`} />
            <Stat value={`~${num(d.unmet)}`} label="items of unmet demand, next 6 weeks" sub="after ordinary trade-ins" />
            <Stat value={`${d.daysToSale} days`} label="median time to sale" sub={`${num(d.comparableSold)} comparable items sold`} />
          </div>
          <StackedWeekly
            title="Unmatched sessions per week, by category"
            unit="unmatched sessions"
            labels={weeks}
            series={d.byCategory.map((c) => ({ label: c.label, color: c.color, actual: c.actual, projected: c.projected }))}
          />
          <WeeklyChart
            title="Matching items newly listed per week"
            unit="items listed"
            labels={weeks}
            actual={d.listings}
            projected={d.projectedListings}
            color={SLATE}
            kind="columns"
            height={120}
          />
          <p>
            Over the next 6 weeks we project about <strong>{num(d.projectedSessions)} unmatched sessions</strong> and only{' '}
            <strong>{num(d.projectedSupply)} new items</strong> from ordinary trade-ins, about{' '}
            {num(Math.round(d.projectedSupply * F.economics.pastBuyerShareOfNewSupply))} of them from these items’ eligible past buyers.
            That leaves an estimated{' '}
            <strong>{num(d.unmet)} items of unmet demand</strong>.
          </p>
          <p>
            {d.offSeason.length === 0
              ? `Timing works for all ${plural(items.length, 'item')}: a trade-in takes about 3 weeks from sign-up to sale, and every item has longer than that left in its season.`
              : `Timing works for ${fits} of ${plural(items.length, 'item')}. ${d.offSeason.map((i) => i.name).join(', ')} ${d.offSeason.length === 1 ? 'runs' : 'run'} out of season before most trade-ins could sell.`}
          </p>
          <ItemTable ids={ids} />
          <Notes
            observed={[
              `New listings fell from ${d.supplyPrior4} to ${d.supplyLast4} over the last two 4-week periods.`,
              'Unmatched sessions are searches and size filters that found nothing in stock.',
            ]}
            assumed={[
              `${pct(F.demand.sessionToSaleRate)} of unmatched sessions would have bought, based on sizes that were in stock.`,
              'Sessions aren’t unique people. Time to sale counts sold items only.',
            ]}
          />
        </Finding>
      )}

      {revealed >= 2 && (
        <Finding n={2} id="owners" title={`You can reach ${num(aud.eligible)} past buyers`}>
          <AudienceWaterfall start={aud.start} steps={aud.steps} eligible={aud.eligible} startLabel="Past buyers of these items, in these sizes" />
          <SplitBar
            label="How we’d use the eligible owners"
            parts={[
              { label: 'Available for the test', value: aud.available, color: ORANGE },
              { label: 'Holdout: no campaign message', value: aud.holdout, color: BLUE },
            ]}
          />
          <Notes
            observed={['Marketing permission is verified in the snapshot.', 'The holdout is picked at random, once, before anyone is contacted.']}
            assumed={[
              'A past buyer still owns the item. Purchase history stands in for ownership.',
              'Only aggregate counts reach Archive. Customer records stay with Alder Ridge.',
            ]}
          />
        </Finding>
      )}

      {revealed >= 3 && (
        <Finding n={3} id="qualification" title="Inspection isn’t turning away much supply">
          <p>
            {num(q.submitted)} matching items were traded in over the last {q.windowDays} days, and {num(q.accepted)} passed inspection. Most of the{' '}
            {num(q.rejected)} rejections were real damage.
          </p>
          <Legend items={[{ label: 'Cosmetic: could be relaxed', color: ORANGE }, { label: 'Real damage: keep the standard', color: BLUE }]} />
          <HBars
            title={`Why trade-ins were rejected, last ${q.windowDays} days`}
            unit="items"
            rows={q.reasons.map((r) => ({ label: r.label, value: r.count, color: r.cosmetic ? ORANGE : BLUE, note: r.cosmetic ? 'cosmetic' : 'damage' }))}
          />
          <p>
            Accepting the cosmetic reasons would add about <strong>{plural(q.recoverableThisSeason, 'item')}</strong> this season. Worth raising with
            your resale team, but it won’t close a gap of {num(d.unmet)}. The supply has to come from owners.
          </p>
        </Finding>
      )}
    </div>
  );
}

function ItemTable({ ids }: { ids: string[] }) {
  const items = itemsFor(F, ids);
  const rows = items.map((i) => ({ item: i, d: itemDemand(F, i), a: itemAudience(F, i), t: itemTiming(F, i) })).sort((a, b) => b.d.unmet - a.d.unmet);
  return (
    <div className="table-scroll">
      <table className="numbers item-table">
        <caption className="chart-title">By item</caption>
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col">Unmatched sessions, 30 days</th>
            <th scope="col">Listed now</th>
            <th scope="col">Unmet demand, 6 weeks</th>
            <th scope="col">Owners to ask</th>
            <th scope="col">Timing</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ item, d, a, t }) => (
            <tr key={item.id}>
              <th scope="row">
                <span className="cat-dot" style={{ background: F.categories.find((c) => c.id === item.category)!.color }} aria-hidden="true" />
                {item.name} <span className="muted small">{item.sizes}</span>
              </th>
              <td>
                <span className="spark-cell">
                  <Sparkline values={itemSeries(F, item).sessions.slice(-8)} label={`8-week trend, ${d.changePct >= 0 ? 'up' : 'down'} ${Math.abs(d.changePct)}%`} />
                  {num(d.last30)}
                </span>
              </td>
              <td>{item.listedNow}</td>
              <td>~{d.unmet}</td>
              <td>{num(a.eligible)}</td>
              <td>{t.fits ? 'Fits' : <span className="warn-text">Season ends first</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ----------------------------------------------------------------------- Plan */

const only = (id: 'email' | 'ads' | 'mail') => ({ email: id === 'email', ads: id === 'ads', mail: id === 'mail' });
const sizeLabel = (share: number) => (share === 1 ? 'Everyone' : `${Math.round(share * 100)}%`);

function creditRange(ids: string[], bonus: number) {
  const credits = itemsFor(F, ids).map((i) => standardCredit(F, i) + bonus);
  if (!credits.length) return '';
  const lo = Math.min(...credits);
  const hi = Math.max(...credits);
  return lo === hi ? `$${lo}` : `$${lo}–$${hi}`;
}

export function PlanPanel({ state, dispatch }: { state: DemoState; dispatch: Dispatch }) {
  const plan = state.plan;
  const editable = state.stage === 'review';
  const compare = offerComparison(F, plan);
  const rec = recommendedOffer(F, plan.items);
  const ids = includedOffers(plan);
  const size = testSizeOf(F, plan);
  const fc = forecastPlan(F, plan);
  const down = downside(F, plan);
  const split = allocate(plan, size);
  const available = availableFor(F, plan.items);
  const isPreset = SIZE_PRESETS.includes(plan.testShare);
  const [custom, setCustom] = useState(!isPreset);
  const [draft, setDraft] = useState(String(size));
  useEffect(() => setDraft(String(size)), [size]);

  const commitCustom = (value: string) => {
    const n = Math.round(Number(value.replace(/[^0-9]/g, '')));
    if (!n || !available) return;
    const owners = Math.max(1, Math.min(available, n));
    dispatch({ type: 'SET_TEST_SHARE', share: owners / available });
  };

  return (
    <div className="plan">
      <p className="lede">
        <strong>{RECOMMENDATION}</strong> The agent suggests the ${offerById(F, rec).bonus} bonus by email, starting with a quarter of the{' '}
        {num(available)} available owners across {plural(plan.items.length, 'item')}.
      </p>
      {!editable && <p className="notice-inline small">This plan is out for approval or approved. Return it for revision to change it.</p>}

      <section className="plan-step" aria-labelledby="offers-h">
        <h3 id="offers-h">1. Choose one or more offers</h3>
        <p className="small muted">
          Every accepted item already earns store credit worth {Math.round(F.economics.standardCreditShare * 100)}% of its resale price. The bonus is on top.
          Each forecast assumes that offer alone goes to {num(size)} owners.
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
                <span className="offer-credit">{creditRange(plan.items, o.bonus)} total credit per item</span>
                <span className="offer-figs">
                  <span><b>{num(o.accepted)}</b> items</span>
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
                  <strong>{c.label}</strong> <span className="muted">· {usd(channelCost(F, only(c.id), size))}</span>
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
          {SIZE_PRESETS.map((share) => {
            const on = !custom && plan.testShare === share;
            return (
              <label key={share} className={on ? 'on' : ''}>
                <input
                  type="radio"
                  name="test-size"
                  checked={on}
                  disabled={!editable}
                  onChange={() => {
                    setCustom(false);
                    dispatch({ type: 'SET_TEST_SHARE', share });
                  }}
                />
                <span className="seg-main">{sizeLabel(share)}</span>
                <span className="seg-sub">{num(Math.round(share * available))}</span>
              </label>
            );
          })}
          <label className={custom ? 'on' : ''}>
            <input type="radio" name="test-size" checked={custom} disabled={!editable} onChange={() => setCustom(true)} />
            <span className="seg-main">Custom</span>
            <span className="seg-sub">{custom ? num(size) : 'Any size'}</span>
          </label>
        </div>
        {custom && (
          <label className="field custom-size">
            <span>Owners to contact first</span>
            <input
              type="text"
              inputMode="numeric"
              value={draft}
              disabled={!editable}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={(e) => commitCustom(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitCustom((e.target as HTMLInputElement).value);
              }}
            />
          </label>
        )}
        <p className="small muted">
          Out of {num(available)} available, spread across the items in proportion to their owners. Starting smaller limits risk. If the approver allows a
          larger maximum, you can go bigger after day 5 without asking again.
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
            <tr><th scope="row">Owners</th><td>{num(size)}</td><td>{num(size)}</td></tr>
            <tr><th scope="row">Items accepted</th><td>{num(fc.baseline.accepted)}</td><td>{num(fc.accepted)}</td></tr>
            <tr><th scope="row">Items sold</th><td>{num(fc.baseline.sold)}</td><td>{num(fc.sold)}</td></tr>
            <tr><th scope="row">Bonus paid</th><td>$0</td><td>{usd(fc.bonusSpend)}</td></tr>
            <tr><th scope="row">Outreach cost</th><td>$0</td><td>{usd(fc.channelCost)}</td></tr>
            <tr className="total"><th scope="row">Your contribution</th><td>{usd(fc.baseline.contribution)}</td><td>{usd(fc.contribution)}</td></tr>
          </tbody>
        </table>
        <p className="lift">
          Net benefit <strong>{signedUsd(fc.lift)}</strong>. Bonus spend is capped at {usd(fc.maxBonusSpend)}: sign-ups close at the limit.
        </p>
        <p className={`callout ${down.lift < 0 ? 'warn' : ''}`}>
          <strong>If items sell slower:</strong> with {num(down.sold)} of {num(down.accepted)} sold in the window, net benefit would be {signedUsd(down.lift)}.
        </p>
      </section>

      <section className="plan-step" aria-labelledby="email-h">
        <h3 id="email-h">4. Review the message{ids.length > 1 ? 's' : ''}</h3>
        <p className="small muted">
          One email per owner. It describes the promotion, then lists the items on it that this owner bought from you, with the credit for each.
        </p>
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
  const example = emailItems(F, plan.items, id).slice(0, 2);
  const [previewOpen, setPreviewOpen] = useState(false);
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
        <button className="secondary small-btn push" onClick={() => setPreviewOpen(true)}>
          Send me a test email
        </button>
      </div>
      <label className="field">
        <span>Subject</span>
        <input type="text" value={copy.subject} disabled={!editable} onChange={(e) => dispatch({ type: 'EDIT_EMAIL', id, copy: { ...copy, subject: e.target.value } })} />
      </label>
      <label className="field">
        <span>Message</span>
        <textarea rows={3} value={copy.body} disabled={!editable} onChange={(e) => dispatch({ type: 'EDIT_EMAIL', id, copy: { ...copy, body: e.target.value } })} />
      </label>
      <div className="dynamic-block" aria-label="Personalized section">
        <span className="dynamic-tag">Personalized for each owner</span>
        <p className="small">The items on this promotion they bought from you, with the credit each would earn. For example:</p>
        <ul className="small">
          {example.map((i) => (
            <li key={i.id}>
              {i.name}, size {i.sizes.split(',')[0]} · <strong>${i.credit} credit</strong>
            </li>
          ))}
        </ul>
      </div>
      <div className="field-row">
        <label className="field">
          <span>Button label</span>
          <input type="text" value={copy.button} disabled={!editable} onChange={(e) => dispatch({ type: 'EDIT_EMAIL', id, copy: { ...copy, button: e.target.value } })} />
        </label>
        <div className="field">
          <span>Button links to</span>
          <span className="link-target">{F.email.link}</span>
        </div>
      </div>
      <PreviewDialog open={previewOpen} onClose={() => setPreviewOpen(false)} plan={plan} offers={[id]} />
    </div>
  );
}

/** The email as an owner would see it, with their own items in the personalized block. */
export function EmailPreview({ plan, id, items }: { plan: Plan; id: OfferId; items: string[] }) {
  const copy = emailFor(F, plan, id);
  const list = emailItems(F, items, id);
  return (
    <figure className="email" aria-label={`$${offerById(F, id).bonus} bonus email preview`}>
      <figcaption>
        From: {F.brand} · Subject: <span className="email-subject-inline">{copy.subject}</span>
      </figcaption>
      <p>Hi Sam,</p>
      <p>{copy.body}</p>
      <div className="email-items">
        <p className="email-items-h">From your past orders</p>
        {list.length === 0 ? (
          <p className="small muted">Choose at least one item this owner bought.</p>
        ) : (
          <ul>
            {list.map((i) => (
              <li key={i.id}>
                <span>
                  {i.name} <span className="muted">· size {i.sizes.split(',')[0]}</span>
                </span>
                <strong>${i.credit} credit</strong>
              </li>
            ))}
          </ul>
        )}
      </div>
      <span className="email-cta" aria-hidden="true">
        {copy.button}
      </span>
      <p className="email-link">{F.email.link}</p>
      <p className="email-foot">One bonus per person. Items must pass inspection. You’re receiving this because you bought from {F.brand}. Unsubscribe.</p>
    </figure>
  );
}

/** Send a test email to yourself. Simulated: the preview renders here and nothing is sent. */
export function PreviewDialog({ open, onClose, plan, offers }: { open: boolean; onClose: () => void; plan: Plan; offers: OfferId[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [to, setTo] = useState(F.email.previewAddress);
  const [offer, setOffer] = useState<OfferId>(offers[0]);
  const [mine, setMine] = useState<string[]>(plan.items.slice(0, 2));
  const [sent, setSent] = useState<string | null>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setSent(null);
      d.showModal();
    }
    if (!open && d.open) d.close();
  }, [open]);
  const toggle = (id: string) => setMine((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
  return (
    <dialog ref={ref} className="preview-dialog" aria-labelledby="pv-h" onClose={onClose} onCancel={onClose}>
      <div className="pv-head">
        <h2 id="pv-h">Send me a test email</h2>
        <button className="ghost" onClick={onClose} aria-label="Close">
          Close
        </button>
      </div>
      <div className="pv-grid">
        <div className="pv-form">
          <label className="field">
            <span>Send to</span>
            <input type="email" value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
          {offers.length > 1 && (
            <label className="field">
              <span>Offer</span>
              <select value={offer} onChange={(e) => setOffer(e.target.value as OfferId)}>
                {offers.map((o) => (
                  <option key={o} value={o}>
                    ${offerById(F, o).bonus} bonus
                  </option>
                ))}
              </select>
            </label>
          )}
          <fieldset className="pv-items">
            <legend>Pretend I bought</legend>
            {itemsFor(F, plan.items).map((i) => (
              <label key={i.id} className="picker-row">
                <input type="checkbox" checked={mine.includes(i.id)} onChange={() => toggle(i.id)} />
                <span>{i.name}</span>
              </label>
            ))}
          </fieldset>
          <button className="primary" disabled={!to.trim() || !mine.length} onClick={() => setSent(to.trim())}>
            Send test email
          </button>
          {sent && (
            <p className="small ok-text" role="status">
              Sent to {sent}. Simulated: this preview is what would arrive. Nothing leaves this page.
            </p>
          )}
        </div>
        <EmailPreview plan={plan} id={offer} items={mine} />
      </div>
    </dialog>
  );
}

/* ------------------------------------------------------------------- Approval */

export function ApprovalPanel({ state }: { state: DemoState }) {
  const plan = state.plan;
  const ids = includedOffers(plan);
  const size = testSizeOf(F, plan);
  const aud = audienceFor(F, plan.items);
  const fc = forecastPlan(F, plan);
  const everyone = forecastPlan(F, plan, aud.available);
  const max = state.approvedMax ?? state.reviewerMax;
  const atMax = forecastPlan(F, plan, Math.max(size, max));
  const channels = F.channels.filter((c) => plan.channels[c.id]).map((c) => c.label.toLowerCase());
  const offers = ids.map((id) => `$${offerById(F, id).bonus}`);
  const [previewOpen, setPreviewOpen] = useState(false);
  const tests = ids.length;
  return (
    <div className="approval">
      <p className="eyebrow">Proposal v{state.proposalVersion} · For {F.brand}’s CRM lead · No one has been contacted</p>
      <h2 className="approval-h">
        {tests > 1 ? `${tests} tests` : `One test`} to unlock supply on {plural(plan.items.length, 'item')}
      </h2>
      <p className="lede">
        {offers.join(' vs. ')} bonus{tests > 1 ? 'es' : ''} by {channels.join(' and ')}, starting with {num(size)} of {num(aud.available)} available past
        buyers. Another {num(aud.holdout)} are held out for comparison.
      </p>
      <p className="callout guardrails">
        <strong>Why one sign-off is enough:</strong> {F.brand}’s legal and privacy teams approved the offer template and the
        audience rules once, when the agent was set up: bonuses up to {usd(Math.max(...F.offers.map((o) => o.bonus)))}, past buyers with marketing permission,
        no one contacted in the last 14 days, and a fixed set of offer terms in every email. This weekly sign-off covers only a run
        inside those limits. Anything outside them goes back to legal and privacy.
      </p>
      <div className="headline-grid">
        <div className="headline-tile accent">
          <span className="sum-label">This test</span>
          <span className="sum-value">{signedUsd(fc.lift)}</span>
          <span className="sum-sub">
            net benefit · ~{num(fc.accepted)} items for {usd(fc.campaignCost)}
          </span>
        </div>
        <div className="headline-tile">
          <span className="sum-label">If it works and we go to everyone</span>
          <span className="sum-value">{signedUsd(everyone.lift)}</span>
          <span className="sum-sub">
            net benefit · ~{num(everyone.accepted)} items from {num(aud.available)} owners
          </span>
        </div>
        <div className="headline-tile">
          <span className="sum-label">Most it can cost</span>
          <span className="sum-value">{usd(atMax.maxBonusSpend + atMax.channelCost)}</span>
          <span className="sum-sub">at {num(Math.max(size, max))} owners. Sign-ups close at the limit.</span>
        </div>
      </div>
      <div className="approval-actions">
        <button className="secondary" onClick={() => setPreviewOpen(true)}>
          Preview the email{tests > 1 ? 's' : ''}
        </button>
        <span className="small muted">See what an owner would receive, with their own items.</span>
      </div>
      <PreviewDialog open={previewOpen} onClose={() => setPreviewOpen(false)} plan={plan} offers={ids} />
      <details className="details">
        <summary>What’s included</summary>
        <dl className="kv">
          <div>
            <dt>Items</dt>
            <dd>{itemsFor(F, plan.items).map((i) => i.name).join(', ')}.</dd>
          </div>
          <div>
            <dt>Excluded</dt>
            <dd>Owners who returned the item, have no marketing permission or were contacted in the last 14 days.</dd>
          </div>
          <div>
            <dt>Timing</dt>
            <dd>Sign-ups close after {F.economics.claimWindowDays} days or at the limit. Everyone who signed up keeps their bonus.</dd>
          </div>
        </dl>
      </details>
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
        In 5 days, {num(s.delivered)} owners got the email. <strong>{num(s.signups)} signed up</strong> to trade in an item and {num(s.shipped)} have shipped
        one. {num(s.accepted)} items have already passed inspection.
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
            { label: 'Shipped an item', value: s.shipped, color: ORANGE },
            { label: 'Passed inspection', value: s.accepted, color: ORANGE },
          ]}
        />
      </div>
      <ProjectionBar
        title="Items accepted: so far, and projected by day 45"
        soFar={s.accepted}
        low={s.projectedLow}
        high={s.projectedHigh}
        forecast={fc.accepted}
        max={Math.max(s.projectedHigh, fc.accepted)}
      />
      <p>
        At this pace we expect <strong>{s.projectedLow}–{s.projectedHigh} items</strong> by day 45, against a plan of {fc.accepted}. The holdout has traded in{' '}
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
                Email the other {num(effects.remaining)} owners the approver allowed. About {effects.expandAdds} more items by day 45.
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
                  : 'The test already reaches everyone the approver allowed.'}
            </p>
          )}
        </div>
        <div className="card">
          <strong>Send a reminder</strong>
          {canRemind ? (
            <>
              <p className="small">
                {num(s.openedNotSignedUp)} owners opened the email but haven’t signed up. One reminder should add about {effects.remindAdds} items.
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
  const factor = Math.abs(r.factor - Math.round(r.factor)) < 0.01 ? String(Math.round(r.factor)) : r.factor.toFixed(1);
  const color = (cat: string) => F.categories.find((c) => c.id === cat)!.color;
  const cats = F.categories.filter((c) => r.byItem.some((b) => b.category === c.id));
  return (
    <div className="results">
      <div className="stat-row">
        <Stat value={signedUsd(r.incrementalContribution)} label="more for you than without the campaign" />
        <Stat value={num(r.accepted)} label="items added to inventory" sub={`${num(r.sold)} sold, ${num(r.unsold)} still listed`} />
        <Stat value={`${usd(r.perOwnerOutreach, 2)} vs. ${usd(r.perOwnerHoldout, 2)}`} label="contribution per owner" sub="campaign vs. holdout" />
      </div>
      <div className="card">
        {cats.length > 1 && <Legend items={cats.map((c) => ({ label: c.label, color: c.color }))} />}
        <HBars
          title="Items added, by product"
          unit="items accepted"
          rows={r.byItem.slice(0, 8).map((b) => ({ label: b.name, value: b.accepted, color: color(b.category) }))}
        />
        {r.byItem.length > 8 && (
          <p className="small muted">
            {r.byItem.length - 8} more items added {num(r.byItem.slice(8).reduce((a, b) => a + b.accepted, 0))}.
          </p>
        )}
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
              <tr><th scope="row">Items accepted</th>{r.groups.map((g) => <td key={g.id}>{num(g.accepted)}</td>)}<td>{num(r.holdout.accepted)}</td></tr>
              <tr><th scope="row">Items sold</th>{r.groups.map((g) => <td key={g.id}>{num(g.sold)}</td>)}<td>{num(r.holdout.sold)}</td></tr>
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
            <div><dt>Extra items accepted</dt><dd>{num(r.incrementalAccepted)}</dd></div>
            <div><dt>Extra items sold</dt><dd>{num(r.incrementalSales)}</dd></div>
            <div><dt>Archive fee revenue from those sales</dt><dd>{usd(r.incrementalArchiveFees)}</dd></div>
          </dl>
          <p className="small muted">Archive’s fees are already taken out of your contribution, so they aren’t added to it.</p>
        </div>
      </div>
      <div className="stat-row">
        <Stat value={num(r.signups)} label="owners signed up" sub={`${num(r.expiredSignups)} never shipped; their spots expired`} />
        <Stat value={usd(r.bonusIssued)} label="bonus credit paid" />
        <Stat value={`${r.medianDaysClaimToListing} days`} label="median from sign-up to listing" />
        <Stat value={`${r.managerMinutes} min`} label="your time" sub={`vs. about ${r.manualBaselineMinutes / 60} hours by hand (illustrative)`} />
      </div>
      <ul className="small muted">
        <li>No statistical significance is claimed. The test measures the message and the bonus together.</li>
        <li>Still to check: whether these sales took buyers away from other items.</li>
      </ul>
    </div>
  );
}

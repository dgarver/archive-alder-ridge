import { useState } from 'react';
import { compactUsd, num, offerById, portfolio, selectionTotals, signedUsd, simulateResults, usd } from '../domain/calc';
import { FIXTURE as F, type PastRun } from '../domain/fixture';
import { SELECTION_STAGES, type Action, type DemoState, type Stage } from '../state/machine';
import { CumulativeBenefit, Sparkline } from './Charts';
import { ItemArt } from './ItemArt';

type Dispatch = (a: Action) => void;

export const STAGE_STATUS: Partial<Record<Stage, string>> = {
  investigating: 'Investigating',
  ready: 'Investigated',
  blocked: 'Blocked',
  review: 'Plan in review',
  pending: 'Waiting for approval',
  approved: 'Approved, ready to launch',
  running: 'Test running · day 5',
  measured: 'Results in · day 45',
};

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

export function Dashboard({ state, dispatch }: { state: DemoState; dispatch: Dispatch }) {
  const [tab, setTab] = useState<'week' | 'history'>('week');
  const p = portfolio(F);
  const selected = state.plan.items;
  const status = STAGE_STATUS[state.stage];
  const isRecommended = sameSet(selected, p.recommendedIds);
  const sel = selectionTotals(F, selected);
  const open = () => dispatch({ type: 'OPEN_CASE' });
  const cta = status ? 'Continue this week’s campaign' : isRecommended ? `Investigate these ${p.recommended.count} items` : `Investigate ${selected.length} selected items`;

  return (
    <div className="dashboard">
      <section className="agent-brief" aria-labelledby="brief-h">
        <div>
          <p className="eyebrow">
            <span className="tag tag-accent">Recommendation</span> Week of {F.agent.week} · Simulated
          </p>
          <h1 id="brief-h">Launch trade-in campaigns on {p.recommended.count} supply-constrained items.</h1>
          <p>
            I reviewed {num(F.agent.itemsReviewed)} {F.brand} items this week. {p.all.count} have more demand than supply. {p.recommended.count} of them clear
            the bar of $1 in net benefit for every $1 spent: about <strong>{signedUsd(p.recommended.benefit)}</strong> for {usd(p.recommended.cost)}. The
            other {p.all.count - p.recommended.count} return less than $1 per $1, and most would lose money.
          </p>
        </div>
        <div className="brief-side">
          <button className="primary brief-action" onClick={open} disabled={!status && !selected.length}>
            {cta}
          </button>
          {status && <p className="status-pill">{status}</p>}
        </div>
      </section>

      <section className="summary-strip" aria-label="This week at a glance">
        <div className="sum-tile">
          <span className="sum-label">Opportunities</span>
          <span className="sum-value">{p.all.count}</span>
          <span className="sum-sub">of {num(F.agent.itemsReviewed)} items reviewed</span>
        </div>
        <div className="sum-tile">
          <span className="sum-label">Above the line</span>
          <span className="sum-value">{p.recommended.count}</span>
          <span className="sum-sub">return $1 or more per $1 spent</span>
        </div>
        <div className="sum-tile accent">
          <span className="sum-label">Recommended {p.recommended.count}</span>
          <span className="sum-value">{signedUsd(p.recommended.benefit)}</span>
          <span className="sum-sub">
            net, for {usd(p.recommended.cost)} · ~{num(p.recommended.accepted)} items
          </span>
        </div>
        <div className="sum-tile">
          <span className="sum-label">All {p.all.count}</span>
          <span className="sum-value">{signedUsd(p.all.benefit)}</span>
          <span className="sum-sub">
            net, for {usd(p.all.cost)} · ~{num(p.all.accepted)} items
          </span>
        </div>
        <div className="sum-chart">
          <CumulativeBenefit
            title="Net benefit as items are added, best first"
            values={p.cumulative}
            names={p.rows.map((r) => r.item.name)}
            cut={p.recommended.count}
          />
        </div>
      </section>

      <nav className="tabs dash-tabs" aria-label="Dashboard views">
        <button className={tab === 'week' ? 'tab on' : 'tab'} aria-current={tab === 'week' ? 'page' : undefined} onClick={() => setTab('week')}>
          This week · {p.all.count} opportunities
        </button>
        <button className={tab === 'history' ? 'tab on' : 'tab'} aria-current={tab === 'history' ? 'page' : undefined} onClick={() => setTab('history')}>
          Past runs · {F.pastRuns.length}
        </button>
        <span className="tabs-note small muted">The agent runs every Monday. Next run: {F.agent.nextRun}.</span>
      </nav>

      {tab === 'week' ? (
        <Opportunities state={state} dispatch={dispatch} selected={selected} sel={sel} isRecommended={isRecommended} onOpen={open} />
      ) : (
        <PastRuns state={state} onOpen={open} />
      )}
    </div>
  );
}

function Opportunities({
  state,
  dispatch,
  selected,
  sel,
  isRecommended,
  onOpen,
}: {
  state: DemoState;
  dispatch: Dispatch;
  selected: string[];
  sel: ReturnType<typeof selectionTotals>;
  isRecommended: boolean;
  onOpen: () => void;
}) {
  const p = portfolio(F);
  const locked = !SELECTION_STAGES.includes(state.stage);
  const allIds = p.rows.map((r) => r.item.id);
  return (
    <>
      <div className="select-bar" role="region" aria-label="Selection">
        <p>
          <strong>{selected.length} selected</strong>
          {selected.length > 0 && (
            <span className="muted">
              {' '}
              · est. {signedUsd(sel.benefit)} net for {usd(sel.cost)}
            </span>
          )}
          {isRecommended && <span className="tag">Agent’s recommendation</span>}
        </p>
        {locked ? (
          <p className="small muted">The selection is locked while this week’s proposal is out for approval or running.</p>
        ) : (
          <div className="select-actions">
            <button className="link-button small" onClick={() => dispatch({ type: 'SET_ITEMS', ids: p.recommendedIds })} disabled={isRecommended}>
              Select recommended
            </button>
            <button className="link-button small" onClick={() => dispatch({ type: 'SET_ITEMS', ids: allIds })} disabled={selected.length === allIds.length}>
              Select all
            </button>
            <button className="link-button small" onClick={() => dispatch({ type: 'SET_ITEMS', ids: [] })} disabled={!selected.length}>
              Clear
            </button>
            {state.stage === 'new' && (
              <button className="primary small-btn" onClick={onOpen} disabled={!selected.length}>
                Investigate {selected.length} selected
              </button>
            )}
          </div>
        )}
      </div>
      {state.notice && state.view === 'dashboard' && (
        <p className="notice" role="alert">
          {state.notice}
        </p>
      )}

      <table className="opp-table">
        <caption className="sr-only">Opportunities this week, ranked by expected net benefit per $1 spent</caption>
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">Selected</span>
            </th>
            <th scope="col">Item</th>
            <th scope="col">Shoppers who couldn’t find their size, 30 days</th>
            <th scope="col" className="r">Listed now</th>
            <th scope="col" className="r">Owners to ask</th>
            <th scope="col" className="r">Est. cost</th>
            <th scope="col" className="r">Est. net benefit</th>
            <th scope="col" className="r">Return per $1</th>
          </tr>
        </thead>
        <tbody>
          {p.rows.map((r, i) => {
            const on = selected.includes(r.item.id);
            const id = `opp-${r.item.id}`;
            return [
              i === p.recommended.count && (
                <tr key="cut" className="cut-row">
                  <td colSpan={8}>
                    <span>
                      Recommended cut line · below here, each $1 spent returns less than $1 in net benefit
                    </span>
                  </td>
                </tr>
              ),
              <tr key={r.item.id} className={`${on ? 'on' : ''} ${r.recommended ? 'above' : 'below'}`}>
                <td className="c-check">
                  <input
                    type="checkbox"
                    id={id}
                    checked={on}
                    disabled={locked}
                    onChange={() => dispatch({ type: 'TOGGLE_ITEM', id: r.item.id })}
                    aria-label={`Include ${r.item.name}`}
                  />
                </td>
                <td className="c-item">
                  <label htmlFor={id} className="item-cell">
                    <ItemArt kind={r.item.art} color={r.item.color} label="" className="opp-art" />
                    <span>
                      <span className="item-name">{r.item.name}</span>
                      <span className="item-meta">
                        Sizes {r.item.sizes} · <span className={`conf conf-${r.confidence.toLowerCase()}`}>{r.confidence} confidence</span>
                      </span>
                      <span className="item-reason">{r.item.reason}</span>
                    </span>
                  </label>
                </td>
                <td className="c-demand" data-label="Couldn’t find their size, 30 days">
                  <span className="opp-num">{num(r.demand.last30)}</span>
                  <Sparkline values={r.demand.recent8} label={`Weekly unmatched sessions for 8 weeks, ${r.demand.changePct >= 0 ? 'up' : 'down'} ${Math.abs(r.demand.changePct)}%`} />
                  <span className="small change">
                    {r.demand.changePct >= 0 ? '▲' : '▼'} {Math.abs(r.demand.changePct)}%
                  </span>
                </td>
                <td className="r" data-label="Listed now">{num(r.item.listedNow)}</td>
                <td className="r" data-label="Owners to ask">{num(r.est.owners)}</td>
                <td className="r" data-label="Est. cost">{usd(r.est.cost)}</td>
                <td className={`r strong ${r.est.benefit < 0 ? 'neg' : ''}`} data-label="Est. net benefit">
                  {signedUsd(r.est.benefit)}
                </td>
                <td className={`r ${r.est.roi < 0 ? 'neg' : ''}`} data-label="Return per $1">
                  {usd(r.est.roi, 2)}
                </td>
              </tr>,
            ];
          })}
        </tbody>
      </table>
      <p className="small muted">
        Estimates assume the ${offerById(F, F.agent.estimateOffer).bonus} bonus by email to every owner the agent can reach. Net benefit is your forecast contribution with the campaign, minus without
        it. Cost covers the bonus and outreach. All figures are synthetic.
      </p>
    </>
  );
}

const RUN_STATUS: Record<PastRun['status'], string> = { running: 'Running', measured: 'Measured', skipped: 'Not launched' };

function PastRuns({ state, onOpen }: { state: DemoState; onOpen: () => void }) {
  const [done, setDone] = useState<Record<string, boolean>>({});
  const current = state.stage !== 'new' ? STAGE_STATUS[state.stage] : null;
  const measured = state.stage === 'measured' && state.run ? simulateResults(F, state.plan, state.run) : null;
  return (
    <>
      <table className="runs-table">
        <caption className="sr-only">Weekly runs and their status</caption>
        <thead>
          <tr>
            <th scope="col">Week of</th>
            <th scope="col">Campaign</th>
            <th scope="col">Status</th>
            <th scope="col" className="r">Owners contacted</th>
            <th scope="col" className="r">Items added</th>
            <th scope="col" className="r">Net benefit</th>
            <th scope="col">Next step</th>
          </tr>
        </thead>
        <tbody>
          {current && (
            <tr className="this-week">
              <td data-label="Week of">
                <strong>{F.agent.week}</strong>
                <span className="block small muted">This week</span>
              </td>
              <td data-label="Campaign">
                {state.plan.items.length} items
                <span className="block small muted">Recommended {portfolio(F).recommended.count}</span>
              </td>
              <td data-label="Status">
                <span className="run-pill running">{current}</span>
              </td>
              <td className="r" data-label="Owners contacted">{state.sendCount ? num(state.sendCount) : '—'}</td>
              <td className="r" data-label="Items added">{measured ? num(measured.accepted) : '—'}</td>
              <td className="r" data-label="Net benefit">{measured ? signedUsd(measured.incrementalContribution) : '—'}</td>
              <td data-label="Next step">
                <button className="secondary small-btn" onClick={onOpen}>
                  Open
                </button>
              </td>
            </tr>
          )}
          {F.pastRuns.map((r) => (
            <tr key={r.week}>
              <td data-label="Week of">
                <strong>{r.week}</strong>
              </td>
              <td data-label="Campaign">
                {r.focus}
                <span className="block small muted">
                  {r.items} items · {r.offer}
                </span>
              </td>
              <td data-label="Status">
                <span className={`run-pill ${r.status}`}>
                  {RUN_STATUS[r.status]}
                  {r.day ? ` · day ${r.day}` : ''}
                </span>
              </td>
              <td className="r" data-label="Owners contacted">{r.contacted ? num(r.contacted) : '—'}</td>
              <td className="r" data-label="Items added">
                {r.accepted !== undefined ? num(r.accepted) : '—'}
                {r.projected && <span className="block small muted">{r.projected[0]}–{r.projected[1]} projected</span>}
              </td>
              <td className={`r strong ${r.net !== undefined && r.net < 0 ? 'neg' : ''}`} data-label="Net benefit">
                {r.net !== undefined ? signedUsd(r.net) : '—'}
                {r.status === 'running' && <span className="block small muted">At day 45</span>}
              </td>
              <td data-label="Next step" className="next-cell">
                <span className="small">{r.note}</span>
                {r.action &&
                  (done[r.week] ? (
                    <span className="small ok-text block">{r.action.done}</span>
                  ) : (
                    <button className="secondary small-btn" onClick={() => setDone((d) => ({ ...d, [r.week]: true }))}>
                      {r.action.label}
                    </button>
                  ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="small muted">
        Earlier runs are illustrative, so the demo has a history to show. Net benefit for completed runs is measured against a holdout at day 45.{' '}
        {compactUsd(F.pastRuns.reduce((a, r) => a + (r.net ?? 0), 0))} net so far from measured runs.
      </p>
    </>
  );
}

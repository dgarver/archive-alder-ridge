import { useEffect, useRef, useState } from 'react';
import { Dashboard } from './components/Dashboard';
import { Decision } from './components/Decision';
import { IntroDialog } from './components/Intro';
import { ItemArt } from './components/ItemArt';
import { ApprovalPanel, InvestigationPanel, PlanPanel, ResultsPanel, TestPanel } from './components/Panels';
import { audienceFor, demandFor, itemsFor, num, portfolio } from './domain/calc';
import { FIXTURE as F } from './domain/fixture';
import { SELECTION_STAGES, formatClock, type Action, type DemoState, type Stage } from './state/machine';
import { useDemo } from './state/useDemo';

type Tab = 'investigation' | 'plan' | 'approval' | 'test' | 'results';

const TAB_LABEL: Record<Tab, string> = {
  investigation: 'Investigation',
  plan: 'Trade-in plan',
  approval: 'Approval',
  test: 'Day 5',
  results: 'Day 45 results',
};

const ORDER: Stage[] = ['new', 'investigating', 'ready', 'review', 'pending', 'approved', 'running', 'measured'];
const rank = (s: Stage) => (s === 'blocked' ? ORDER.indexOf('ready') : ORDER.indexOf(s));

/** Sections reached so far. Unreached sections are not rendered. */
function reachedTabs(stage: Stage): Tab[] {
  const r = rank(stage);
  const tabs: Tab[] = ['investigation'];
  if (r >= rank('review')) tabs.push('plan');
  if (r >= rank('pending')) tabs.push('approval');
  if (r >= rank('running')) tabs.push('test');
  if (r >= rank('measured')) tabs.push('results');
  return tabs;
}
const tabForStage = (stage: Stage): Tab => reachedTabs(stage).slice(-1)[0];

export default function App() {
  const { state, dispatch, revealed } = useDemo();
  const [tab, setTab] = useState<Tab>(() => tabForStage(state.stage));
  const headingRef = useRef<HTMLHeadingElement>(null);
  const prev = useRef({ stage: state.stage, view: state.view });
  const tabs = reachedTabs(state.stage);
  const active = tabs.includes(tab) ? tab : tabForStage(state.stage);

  // Advance the work area in place on a new stage or view, and move focus to the new decision.
  useEffect(() => {
    const before = prev.current;
    prev.current = { stage: state.stage, view: state.view };
    if (before.stage === state.stage && before.view === state.view) return;
    window.scrollTo({ top: 0 });
    if (state.view !== 'case') return;
    setTab(tabForStage(state.stage));
    if (before.stage !== state.stage && state.stage !== 'investigating') headingRef.current?.focus({ preventScroll: true });
  }, [state.stage, state.view]);

  const inCase = state.view === 'case';
  return (
    <div className="app">
      <IntroDialog open={state.introOpen} onClose={() => dispatch({ type: 'CLOSE_INTRO' })} />
      <header className="topbar">
        <nav className="crumbs" aria-label="Breadcrumb">
          <span className="crumb-root">{F.brand}</span>
          <span className="sep" aria-hidden="true">/</span>
          <span className="crumb-plain">Growth agents</span>
          <span className="sep" aria-hidden="true">/</span>
          {inCase ? (
            <button className="link-button crumb" onClick={() => dispatch({ type: 'GO_DASHBOARD' })}>
              Demand-informed inventory acquisition
            </button>
          ) : (
            <span className="crumb current" aria-current="page">
              Demand-informed inventory acquisition
            </span>
          )}
          {inCase && (
            <>
              <span className="sep" aria-hidden="true">/</span>
              <span className="crumb current" aria-current="page">
                Week of {F.agent.week}
              </span>
            </>
          )}
        </nav>
        <div className="topbar-right">
          <span className="demo-label">Demo · Synthetic data</span>
          <span className="clock" title="Simulated time">
            {formatClock(state.clock)}
          </span>
          <button className="ghost" onClick={() => dispatch({ type: 'OPEN_INTRO' })}>
            About this demo
          </button>
          <button className="ghost" onClick={() => dispatch({ type: 'RESET' })}>
            Reset demo
          </button>
        </div>
      </header>

      <main>
        {!inCase ? (
          <Dashboard state={state} dispatch={dispatch} />
        ) : (
          <>
            <CaseBand state={state} dispatch={dispatch} />
            <div className="workspace">
              <div className="work">
                <nav className="tabs" aria-label="Campaign sections">
                  {tabs.map((t) => (
                    <button key={t} className={t === active ? 'tab on' : 'tab'} aria-current={t === active ? 'step' : undefined} onClick={() => setTab(t)}>
                      {TAB_LABEL[t]}
                    </button>
                  ))}
                </nav>
                <div className="panel">
                  {active === 'investigation' && <InvestigationPanel revealed={revealed} items={state.plan.items} />}
                  {active === 'plan' && <PlanPanel state={state} dispatch={dispatch} />}
                  {active === 'approval' && <ApprovalPanel state={state} />}
                  {active === 'test' && <TestPanel state={state} dispatch={dispatch} />}
                  {active === 'results' && <ResultsPanel state={state} />}
                </div>
              </div>
              <Decision ref={headingRef} state={state} revealed={revealed} dispatch={dispatch} />
            </div>
          </>
        )}
      </main>
      <footer className="foot">
        Demo · Synthetic data. {F.brand} is fictional. The agent, the approver, the messages and the results are simulated. Nothing is sent or connected to a
        live system.
      </footer>
    </div>
  );
}

function CaseBand({ state, dispatch }: { state: DemoState; dispatch: (a: Action) => void }) {
  const ids = state.plan.items;
  const items = itemsFor(F, ids);
  const d = demandFor(F, ids);
  const aud = audienceFor(F, ids);
  const shown = items.slice(0, 7);
  return (
    <section className="case" aria-label="Campaign">
      <div className="case-title">
        <p className="eyebrow">Week of {F.agent.week} · Trade-in campaign</p>
        <h1>
          {ids.length} item{ids.length === 1 ? '' : 's'} with more demand than supply
        </h1>
        <div className="case-items">
          <span className="thumbs" aria-hidden="true">
            {shown.map((i) => (
              <ItemArt key={i.id} kind={i.art} color={i.color} label="" className="thumb" />
            ))}
            {items.length > shown.length && <span className="thumb more">+{items.length - shown.length}</span>}
          </span>
          <ItemPicker state={state} dispatch={dispatch} />
        </div>
      </div>
      <ul className="metrics">
        <li>
          <span className="metric-value">{num(d.last30)}</span>
          <span className="metric-label">shoppers couldn’t find their size, 30 days</span>
        </li>
        <li>
          <span className="metric-value">{num(d.listedNow)}</span>
          <span className="metric-label">listed now</span>
        </li>
        <li>
          <span className="metric-value">{num(aud.eligible)}</span>
          <span className="metric-label">past buyers you can ask</span>
        </li>
      </ul>
    </section>
  );
}

/** Multi-select filter for the items in the campaign. Locked once the plan is out for approval. */
function ItemPicker({ state, dispatch }: { state: DemoState; dispatch: (a: Action) => void }) {
  const p = portfolio(F);
  const locked = !SELECTION_STAGES.includes(state.stage);
  const selected = state.plan.items;
  const groups = [
    { label: 'Above the cut line', rows: p.rows.filter((r) => r.recommended) },
    { label: 'Below the cut line', rows: p.rows.filter((r) => !r.recommended) },
  ];
  return (
    <details className="picker">
      <summary>
        Items: {selected.length} selected <span aria-hidden="true">▾</span>
      </summary>
      <div className="picker-panel">
        {locked ? (
          <p className="small muted">Locked: proposal v{state.proposalVersion} covers these items. Revise the plan to change them.</p>
        ) : (
          <p className="picker-actions">
            <button className="link-button small" onClick={() => dispatch({ type: 'SET_ITEMS', ids: p.recommendedIds })}>
              Select recommended
            </button>
            <button className="link-button small" onClick={() => dispatch({ type: 'SET_ITEMS', ids: [] })}>
              Clear
            </button>
          </p>
        )}
        {groups.map((g) => (
          <fieldset key={g.label} disabled={locked}>
            <legend>{g.label}</legend>
            {g.rows.map((r) => (
              <label key={r.item.id} className="picker-row">
                <input type="checkbox" checked={selected.includes(r.item.id)} onChange={() => dispatch({ type: 'TOGGLE_ITEM', id: r.item.id })} />
                <span>{r.item.name}</span>
                <span className="muted small">{r.item.sizes}</span>
              </label>
            ))}
          </fieldset>
        ))}
      </div>
    </details>
  );
}

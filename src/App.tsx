import { useEffect, useRef, useState } from 'react';
import { Dashboard } from './components/Dashboard';
import { Decision } from './components/Decision';
import { IntroDialog } from './components/Intro';
import { ItemArt } from './components/ItemArt';
import { ApprovalPanel, InvestigationPanel, PlanPanel, ResultsPanel, TestPanel } from './components/Panels';
import { num } from './domain/calc';
import { FIXTURE as F } from './domain/fixture';
import { formatClock, type Stage } from './state/machine';
import { useDemo } from './state/useDemo';

type Tab = 'investigation' | 'plan' | 'approval' | 'test' | 'results';

const TAB_LABEL: Record<Tab, string> = {
  investigation: 'Investigation',
  plan: 'Trade-in plan',
  approval: 'Brand approval',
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

const featured = F.opportunities.find((o) => o.walkthrough)!;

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
          <span className="crumb-root">Growth agent</span>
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
                {featured.brand} jacket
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
          <Dashboard stage={state.stage} onOpen={() => dispatch({ type: 'OPEN_CASE' })} />
        ) : (
          <>
            <section className="case" aria-label="Opportunity">
              <ItemArt kind={featured.art} color={featured.color} label={`${featured.brand} ${featured.item}`} className="case-art" />
              <div className="case-title">
                <p className="eyebrow">
                  {featured.brand} · Sizes {featured.sizes}
                </p>
                <h1>{featured.item}</h1>
              </div>
              <ul className="metrics">
                <li>
                  <span className="metric-value">{num(F.case.opening.unmatchedSessions)}</span>
                  <span className="metric-label">sessions couldn’t find their size, 30 days</span>
                </li>
                <li>
                  <span className="metric-value">{F.case.opening.availableUnits}</span>
                  <span className="metric-label">listed now</span>
                </li>
              </ul>
            </section>

            <div className="workspace">
              <div className="work">
                <nav className="tabs" aria-label="Case sections">
                  {tabs.map((t) => (
                    <button key={t} className={t === active ? 'tab on' : 'tab'} aria-current={t === active ? 'step' : undefined} onClick={() => setTab(t)}>
                      {TAB_LABEL[t]}
                    </button>
                  ))}
                </nav>
                <div className="panel">
                  {active === 'investigation' && <InvestigationPanel revealed={revealed} />}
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
        Demo · Synthetic data. All brands are fictional. The agent, the brand reviewer, the messages and the results are simulated. Nothing is sent or
        connected to a live system.
      </footer>
    </div>
  );
}

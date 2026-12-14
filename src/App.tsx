import { useEffect, useRef, useState } from 'react';
import { Decision } from './components/Decision';
import { Jacket } from './components/Jacket';
import { ApprovalPanel, InvestigationPanel, MonitoringPanel, OpportunityPanel, PlanPanel, ResultsPanel } from './components/Panels';
import { num } from './domain/calc';
import { FIXTURE as F } from './domain/fixture';
import { formatClock, type Stage } from './state/machine';
import { useDemo } from './state/useDemo';

type Tab = 'opportunity' | 'investigation' | 'plan' | 'approval' | 'launch' | 'results';

const TAB_LABEL: Record<Tab, string> = {
  opportunity: 'Opportunity',
  investigation: 'Investigation',
  plan: 'Trade-in plan',
  approval: 'Brand approval',
  launch: 'Simulated test',
  results: 'Day 45 results',
};

const ORDER: Stage[] = ['detected', 'investigating', 'ready', 'review', 'pending', 'approved', 'running', 'measured'];
const rank = (s: Stage) => (s === 'held' ? ORDER.indexOf('ready') : ORDER.indexOf(s));

/** Sections reached so far. Unreached sections are not rendered (no inactive navigation). */
function reachedTabs(stage: Stage): Tab[] {
  const r = rank(stage);
  const tabs: Tab[] = ['opportunity'];
  if (r >= rank('investigating')) tabs.push('investigation');
  if (r >= rank('review')) tabs.push('plan');
  if (r >= rank('pending')) tabs.push('approval');
  if (r >= rank('running')) tabs.push('launch');
  if (r >= rank('measured')) tabs.push('results');
  return tabs;
}

function tabForStage(stage: Stage): Tab {
  const t = reachedTabs(stage);
  return t[t.length - 1];
}

export default function App() {
  const { state, dispatch, revealed } = useDemo();
  const [tab, setTab] = useState<Tab>(() => tabForStage(state.stage));
  const headingRef = useRef<HTMLHeadingElement>(null);
  const prevStage = useRef<Stage>(state.stage);
  const tabs = reachedTabs(state.stage);
  const active = tabs.includes(tab) ? tab : tabForStage(state.stage);

  // Advance the work area in place when the stage moves forward, and move focus to the new decision.
  useEffect(() => {
    const prev = prevStage.current;
    prevStage.current = state.stage;
    if (prev === state.stage) return;
    const intakeToggle = (prev === 'ready' || prev === 'held' || prev === 'review' || prev === 'pending' || prev === 'approved') && (state.stage === 'ready' || state.stage === 'held');
    if (intakeToggle) {
      setTab('investigation');
      return;
    }
    setTab(tabForStage(state.stage));
    const wide = window.innerWidth > 900;
    // Wide screens: the new section starts at the top while the decision column stays in view.
    if (wide && state.stage !== 'investigating') window.scrollTo({ top: 0 });
    if (state.stage !== 'investigating') headingRef.current?.focus({ preventScroll: wide });
  }, [state.stage]);

  const o = F.opening;
  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-name">Alder Ridge</span>
          <span className="sep" aria-hidden="true">/</span>
          <span>Resale</span>
        </div>
        <div className="topbar-right">
          <span className="role">{state.stage === 'pending' ? 'Brand reviewer (simulated)' : 'Growth manager'}</span>
          <span className="demo-label">Demo · Synthetic data</span>
          <span className="clock" title="Simulated time">
            {formatClock(state.clock)}
          </span>
          <button className="ghost" onClick={() => dispatch({ type: 'RESET' })}>
            Reset demo
          </button>
        </div>
      </header>

      <main>
        <section className="case" aria-label="Case summary">
          <Jacket className="jacket" />
          <div className="case-title">
            <p className="eyebrow">{F.category} · Sizes M and L</p>
            <h1>Should we ask for more jackets?</h1>
          </div>
          <ul className="metrics">
            <li>
              <span className="metric-value num">{num(o.unmatchedSessions)}</span>
              <span className="metric-label">unmatched high-intent sessions, last {o.windowDays} days</span>
            </li>
            <li>
              <span className="metric-value num">{o.availableUnits}</span>
              <span className="metric-label">matching units available now, {o.availableBySize.M} per size</span>
            </li>
            <li>
              <span className="metric-value num">{o.medianDaysToSale} days</span>
              <span className="metric-label">median time to sale, {o.comparableSold} comparable jackets sold</span>
            </li>
          </ul>
        </section>

        <div className="workspace">
          <div className="work">
            {tabs.length > 1 && (
              <nav className="tabs" aria-label="Case file">
                {tabs.map((t) => (
                  <button key={t} className={t === active ? 'tab on' : 'tab'} aria-current={t === active ? 'step' : undefined} onClick={() => setTab(t)}>
                    {TAB_LABEL[t]}
                  </button>
                ))}
              </nav>
            )}
            <div className="panel">
              {active === 'opportunity' && <OpportunityPanel />}
              {active === 'investigation' && (
                <InvestigationPanel state={state} revealed={revealed} onIntake={(value) => dispatch({ type: 'SET_INTAKE', value })} />
              )}
              {active === 'plan' && <PlanPanel />}
              {active === 'approval' && <ApprovalPanel state={state} />}
              {active === 'launch' && <MonitoringPanel />}
              {active === 'results' && <ResultsPanel />}
            </div>
          </div>
          <Decision ref={headingRef} state={state} revealed={revealed} dispatch={dispatch} />
        </div>
      </main>
      <footer className="foot">
        Demo · Synthetic data. Alder Ridge is a fictional brand. The agent, brand reviewer, emails and results are simulated. Nothing is sent or
        connected to a live system.
      </footer>
    </div>
  );
}

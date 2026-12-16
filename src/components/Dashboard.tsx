import { featuredEstimate, num, signedUsd, usd } from '../domain/calc';
import { FIXTURE as F, type Opportunity } from '../domain/fixture';
import type { Stage } from '../state/machine';
import { Sparkline } from './Charts';
import { ItemArt } from './ItemArt';

const RANK: Record<Opportunity['confidence'], number> = { High: 0, Medium: 1, Low: 2 };

/** Featured case figures come from the plan model; the others are authored. */
export function opportunities(): Opportunity[] {
  const est = featuredEstimate(F);
  return F.opportunities
    .map((o) => (o.walkthrough ? { ...o, estCost: est.cost, estBenefit: est.benefit, eligibleOwners: est.owners } : o))
    .sort((a, b) => RANK[a.confidence] - RANK[b.confidence] || b.estBenefit - a.estBenefit);
}

const STAGE_STATUS: Partial<Record<Stage, string>> = {
  investigating: 'Investigating',
  ready: 'Investigated',
  blocked: 'Blocked',
  review: 'Plan in review',
  pending: 'Waiting for brand approval',
  approved: 'Approved, ready to launch',
  running: 'Test running',
  measured: 'Results in',
};

export function Dashboard({ stage, onOpen }: { stage: Stage; onOpen: () => void }) {
  const list = opportunities();
  const [top, second] = list;
  const status = STAGE_STATUS[stage];
  return (
    <div className="dashboard">
      <section className="agent-brief" aria-labelledby="brief-h">
        <div>
          <p className="eyebrow">
            Agent summary · {F.agent.reviewedAt} · Simulated
          </p>
          <h1 id="brief-h">
            Start with the {top.brand} {top.item.toLowerCase()}.
          </h1>
          <p>
            I reviewed {F.agent.itemsReviewed} items across {F.agent.brandsReviewed} brands. {list.length} have more demand than supply. This
            one has the strongest signal and the best expected return: {num(top.unmatchedSessions)} shoppers couldn’t find their size in 30
            days, and only {top.availableNow} are listed. The {second.brand} {second.item.toLowerCase()} is also worth a look.
          </p>
        </div>
        <button className="primary brief-action" onClick={onOpen}>
          {status ? 'Continue' : 'Open investigation'}
        </button>
      </section>

      <div className="list-head">
        <h2>Opportunities to add supply</h2>
        <p className="muted small">Ranked by the agent’s confidence that new supply would sell, then by expected net benefit.</p>
      </div>

      <ol className="opps">
        {list.map((o, i) => (
          <li key={o.id} className={`opp ${o.walkthrough ? 'featured' : 'preview'}`}>
            <ItemArt kind={o.art} color={o.color} label={`${o.brand} ${o.item}`} className="opp-art" />
            <div className="opp-name">
              <div className="opp-flags">
                {i === 0 && <span className="tag tag-accent">Agent’s pick</span>}
                {i === 1 && <span className="tag">Also worth a look</span>}
                <span className={`tag conf-${o.confidence.toLowerCase()}`}>{o.confidence} confidence</span>
              </div>
              <h3>
                {o.walkthrough ? (
                  <button className="link-button" onClick={onOpen}>
                    {o.brand} · {o.item}
                  </button>
                ) : (
                  <>
                    {o.brand} · {o.item}
                  </>
                )}
              </h3>
              <p className="muted small">
                Sizes {o.sizes}. {o.confidenceReason}
              </p>
              {o.walkthrough && status && <p className="status-pill">{status}</p>}
              {!o.walkthrough && <p className="small muted">Preview only. The demo walks through the agent’s pick.</p>}
            </div>
            <dl className="opp-stats">
              <div className="opp-signal">
                <dt>Shoppers who couldn’t find their size, 30 days</dt>
                <dd>
                  <span className="opp-num">{num(o.unmatchedSessions)}</span>
                  <Sparkline values={o.weeklySessions} label={`Weekly unmatched sessions for 8 weeks, ${o.sessionsChangePct >= 0 ? 'up' : 'down'} ${Math.abs(o.sessionsChangePct)}%`} />
                  <span className="small">
                    {o.sessionsChangePct >= 0 ? '▲' : '▼'} {Math.abs(o.sessionsChangePct)}% vs. prior 30 days
                  </span>
                </dd>
              </div>
              <div>
                <dt>Listed now</dt>
                <dd className="opp-num">{num(o.availableNow)}</dd>
              </div>
              <div>
                <dt>Owners we could ask</dt>
                <dd className="opp-num">{num(o.eligibleOwners)}</dd>
              </div>
              <div>
                <dt>Est. campaign cost</dt>
                <dd className="opp-num">{usd(o.estCost)}</dd>
              </div>
              <div>
                <dt>Est. net benefit</dt>
                <dd className={`opp-num ${o.estBenefit < 0 ? 'neg' : ''}`}>{signedUsd(o.estBenefit)}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ol>
      <p className="small muted">
        Net benefit is the brand’s forecast contribution with the campaign, minus without it. Cost covers the trade-in bonus and outreach.
        All figures are synthetic.
      </p>
    </div>
  );
}

import { describe, expect, it } from 'vitest';
import {
  type Plan,
  allocate,
  audienceFor,
  channelMultiplier,
  claimSignups,
  defaultEmail,
  defaultPlan,
  demandFor,
  downside,
  emailItems,
  forecastPlan,
  itemById,
  itemEstimate,
  itemTiming,
  nextStepEffects,
  offerComparison,
  orderIds,
  portfolio,
  qualificationFor,
  recommendedOffer,
  resultRecommendation,
  simulateDay5,
  simulateResults,
  testSizeOf,
} from '../../src/domain/calc';
import { FIXTURE, type Fixture } from '../../src/domain/fixture';
import { checkExpand, checkLaunch, evaluateReadiness, monitorActivity, planProblems } from '../../src/domain/guards';

const clone = (): Fixture => structuredClone(FIXTURE);
const offers = (on: Partial<Record<'b5' | 'b10' | 'b20', number>>): Plan['offers'] => ({
  b5: { included: 'b5' in on, weight: on.b5 ?? 50 },
  b10: { included: 'b10' in on, weight: on.b10 ?? 50 },
  b20: { included: 'b20' in on, weight: on.b20 ?? 50 },
});
const plan = () => defaultPlan(FIXTURE);
const jacketOnly = (): Plan => ({ ...plan(), items: ['w-insulated'], offers: offers({ b10: 50 }), testShare: 1 });

describe('portfolio', () => {
  it('ranks 23 opportunities by return per $1 and draws the cut line at $1', () => {
    const p = portfolio(FIXTURE);
    expect(p.rows).toHaveLength(23);
    expect(p.recommended.count).toBe(12);
    for (let i = 1; i < p.rows.length; i++) expect(p.rows[i - 1].est.roi).toBeGreaterThanOrEqual(p.rows[i].est.roi);
    expect(p.rows.every((r) => r.recommended === r.est.roi >= 1)).toBe(true);
  });
  it('totals the recommended set and everything', () => {
    const p = portfolio(FIXTURE);
    expect([p.recommended.cost, p.recommended.benefit]).toEqual([6543, 16168]);
    expect([p.all.cost, p.all.benefit]).toEqual([12772, 13306]);
    expect(p.cumulative[11]).toBe(16168);
    // Two items just below the line still add a little, then the rest lose money.
    expect(Math.max(...p.cumulative)).toBe(17090);
    expect(p.cumulative[22]).toBe(13306);
  });
  it('keeps the original jacket economics: $10 by email to all 6,736 owners', () => {
    expect(itemEstimate(FIXTURE, itemById(FIXTURE, 'w-insulated'))).toMatchObject({ cost: 1001, benefit: 2563, accepted: 90, owners: 8420 });
  });
  it('flags items whose trade-in path runs past the season', () => {
    expect(itemTiming(FIXTURE, itemById(FIXTURE, 'kids-snow-bib')).fits).toBe(false);
    const bib = portfolio(FIXTURE).rows.find((r) => r.item.id === 'kids-snow-bib')!;
    expect(bib.confidence).toBe('Low');
    expect(bib.recommended).toBe(false);
  });
  it('orders any selection in ranked order', () => {
    expect(orderIds(FIXTURE, ['w-insulated', 'kids-fleece', 'w-long-down'])).toEqual(['w-long-down', 'w-insulated', 'kids-fleece']);
  });
});

describe('evidence for a set', () => {
  it('the jacket alone reproduces the original demand numbers', () => {
    expect(demandFor(FIXTURE, ['w-insulated'])).toMatchObject({ last30: 1240, prior30: 906, changePct: 37, projectedSessions: 1942, projectedSupply: 4, unmet: 151 });
  });
  it('sums demand across the recommended items and stacks it by category', () => {
    const d = demandFor(FIXTURE, plan().items);
    expect(d).toMatchObject({ count: 12, last30: 7599, changePct: 24, listedNow: 42, unmet: 848 });
    expect(d.byCategory.map((c) => c.id)).toEqual(['outerwear', 'knitwear', 'footwear', 'kids']);
    const week = d.byCategory.reduce((a, c) => a + c.actual[11], 0);
    expect(week).toBe(plan().items.reduce((a, id) => a + itemById(FIXTURE, id).demand.now, 0));
  });
  it('aggregates rejection reasons; relaxing cosmetic ones recovers little', () => {
    const q = qualificationFor(FIXTURE, plan().items);
    expect(q).toMatchObject({ submitted: 354, accepted: 231, rejected: 123, recoverableThisSeason: 17 });
    expect(q.reasons[0]).toEqual({ label: 'Stains or tears', count: 38, cosmetic: false });
  });
  it('applies exclusions and a 20% holdout per item', () => {
    const a = audienceFor(FIXTURE, ['w-insulated']);
    expect(a.steps.map((s) => s.remaining)).toEqual([9400, 8700, 8420]);
    expect([a.eligible, a.holdout, a.available]).toEqual([8420, 1684, 6736]);
    const all = audienceFor(FIXTURE, plan().items);
    expect([all.eligible, all.holdout, all.available]).toEqual([58434, 11687, 46747]);
  });
});

describe('forecast', () => {
  it('reproduces the original jacket case', () => {
    const fc = forecastPlan(FIXTURE, jacketOnly());
    expect([fc.accepted, fc.sold, Math.round(fc.contribution), Math.round(fc.baseline.contribution), fc.lift]).toEqual([90, 72, 2635, 71, 2563]);
    expect(fc.maxBonusSpend).toBe(1100);
  });
  it('the default plan: $10 by email to a quarter of the recommended set', () => {
    const p = plan();
    expect(recommendedOffer(FIXTURE, p.items)).toBe('b10');
    expect(testSizeOf(FIXTURE, p)).toBe(11687);
    const fc = forecastPlan(FIXTURE, p);
    expect([fc.accepted, fc.sold, fc.lift, fc.campaignCost, fc.maxBonusSpend]).toEqual([146, 117, 4042, 1636, 1780]);
  });
  it('compares offers: $10 beats $5 and $20', () => {
    const c = offerComparison(FIXTURE, plan());
    expect(c.map((o) => o.lift)).toEqual([3631, 4042, 3427]);
  });
  it('ads lower the net benefit and postcards lose money', () => {
    const p = plan();
    expect(forecastPlan(FIXTURE, { ...p, channels: { email: true, ads: true, mail: false } }).lift).toBe(3710);
    expect(forecastPlan(FIXTURE, { ...p, channels: { email: true, ads: false, mail: true } }).lift).toBe(-4478);
    expect(channelMultiplier(FIXTURE, { email: true, ads: true, mail: false })).toBeCloseTo(1.12);
  });
  it('shows the downside when items sell slower', () => {
    expect(downside(FIXTURE, plan())).toEqual({ accepted: 146, sold: 89, lift: 861 });
  });
  it('splits owners across offers by weight', () => {
    expect(allocate({ ...plan(), offers: offers({ b10: 75, b20: 25 }) }, 1000).map((g) => g.owners)).toEqual([750, 250]);
  });
});

describe('messages', () => {
  it('the default email promotes the set and lists the owner’s own items', () => {
    const e = defaultEmail(FIXTURE, 'b10');
    expect(e.subject).toBe('Earn a $10 bonus and give your old gear a better home');
    expect(e.button).toBe('Start your trade-in');
    expect(emailItems(FIXTURE, ['w-insulated', 'w-long-down'], 'b10')).toEqual([
      { id: 'w-insulated', name: 'Women’s insulated jacket', sizes: 'M, L', credit: 40 },
      { id: 'w-long-down', name: 'Women’s long down coat', sizes: 'S, M', credit: 51 },
    ]);
  });
});

describe('simulation', () => {
  const p = plan();
  const size = testSizeOf(FIXTURE, p);
  const all = audienceFor(FIXTURE, p.items).available;
  it('day 5 snapshot and projection', () => {
    const s = simulateDay5(FIXTURE, p, { initialOwners: size });
    expect([s.delivered, s.opened, s.clicked, s.signups, s.shipped, s.accepted, s.unsubscribed]).toEqual([11512, 5065, 702, 105, 64, 19, 24]);
    expect([s.projected, s.projectedLow, s.projectedHigh]).toEqual([156, 137, 175]);
  });
  it('explains what going bigger or reminding would add', () => {
    expect(nextStepEffects(FIXTURE, p, { initialOwners: size, expandedOwners: 0, reminded: false }, all)).toEqual({ remaining: 35060, expandAdds: 444, remindAdds: 8 });
  });
  it('ordinary trade-ins from eligible owners stay within the investigation’s supply projection', () => {
    const r = simulateResults(FIXTURE, p, { initialOwners: size, expandedOwners: all - size, reminded: false });
    const d = demandFor(FIXTURE, p.items);
    const eligible = audienceFor(FIXTURE, p.items).eligible;
    const impliedAllOwners = (r.holdout.accepted / r.holdout.owners) * eligible;
    expect(impliedAllOwners).toBeLessThan(d.projectedSupply);
    expect(d.projectedSupply).toBe(89);
  });
  it('day 45 results against a scaled holdout', () => {
    const r = simulateResults(FIXTURE, p, { initialOwners: size, expandedOwners: all - size, reminded: false });
    expect([r.accepted, r.sold, r.signups, r.bonusIssued, r.incrementalContribution]).toEqual([600, 488, 650, 6000, 17522]);
    expect(r.factor).toBeCloseTo(4, 3);
    expect([r.holdout.accepted, r.holdout.sold]).toEqual([11, 9]);
    expect(r.byItem).toHaveLength(12);
    expect(resultRecommendation(r, false).verdict).toBe('repeat');
  });
  it('without expansion the holdout is the same size as the test', () => {
    const r = simulateResults(FIXTURE, p, { initialOwners: size, expandedOwners: 0, reminded: false });
    expect(r.factor).toBe(1);
    expect(r.incrementalContribution).toBe(4573);
  });
  it('with several offers, names the best per owner', () => {
    const r = simulateResults(FIXTURE, { ...p, offers: offers({ b5: 50, b10: 50, b20: 50 }) }, { initialOwners: size, expandedOwners: all - size, reminded: false });
    expect(r.best.id).toBe('b10');
    expect(resultRecommendation(r, true).headline).toMatch(/\$10 bonus worked best/);
  });
  it('sign-ups close at the limit and existing ones are honored', () => {
    expect(claimSignups(50, 10, 55)).toEqual({ granted: 5, refused: 5, total: 55, closed: true });
  });
});

describe('guards', () => {
  it('ready with the recommended set; no campaign for money-losing items or nothing', () => {
    expect(evaluateReadiness(FIXTURE, plan().items).kind).toBe('ready');
    expect(evaluateReadiness(FIXTURE, ['kids-fleece', 'kids-rain-shell']).kind).toBe('no_campaign');
    expect(evaluateReadiness(FIXTURE, []).kind).toBe('no_campaign');
  });
  it('blocks outreach on stale data or unverified consent', () => {
    const f = clone();
    f.demand.snapshotAgeMinutes = 26 * 60;
    f.audience.consentVerified = false;
    const r = evaluateReadiness(f, plan().items);
    expect(r.kind).toBe('blocked');
    if (r.kind === 'blocked') expect(r.blockers.map((b) => b.code)).toEqual(['demand_snapshot', 'consent']);
  });
  it('a plan needs items, an offer, a channel and complete emails', () => {
    expect(planProblems(FIXTURE, plan())).toEqual([]);
    expect(planProblems(FIXTURE, { ...plan(), items: [] })[0]).toMatch(/item/);
    expect(planProblems(FIXTURE, { ...plan(), offers: offers({}) })[0]).toMatch(/offer/);
    expect(planProblems(FIXTURE, { ...plan(), emails: { b10: { subject: '', body: 'x', button: 'y' } } })[0]).toMatch(/subject/);
  });
  it('launch needs the approved version, within the approved maximum, never twice', () => {
    const ctx = { approvedVersion: 1, proposalVersion: 1, approvedMax: 11687, sendCount: 0 };
    expect(checkLaunch(FIXTURE, plan(), ctx).ok).toBe(true);
    expect(checkLaunch(FIXTURE, plan(), { ...ctx, proposalVersion: 2 }).ok).toBe(false);
    expect(checkLaunch(FIXTURE, plan(), { ...ctx, approvedMax: 5000 }).ok).toBe(false);
    expect(checkLaunch(FIXTURE, plan(), { ...ctx, sendCount: 1 }).ok).toBe(false);
  });
  it('expansion stays within the approved maximum, once', () => {
    expect(checkExpand(11687, 46747, false).ok).toBe(true);
    expect(checkExpand(46747, 46747, false).ok).toBe(false);
    expect(checkExpand(11687, 46747, true).ok).toBe(false);
  });
  it('pauses on spend over the limit or contacts after unsubscribe', () => {
    const base = { signups: 10, signupLimit: 20, bonusCommitted: 100, maxBonusSpend: 200, duplicateContacts: 0, ineligibleSends: 0, unsubscribed: 2, contactsAfterUnsubscribe: 0 };
    expect(monitorActivity(base).paused).toBe(false);
    expect(monitorActivity({ ...base, bonusCommitted: 300 }).paused).toBe(true);
    expect(monitorActivity({ ...base, contactsAfterUnsubscribe: 1 }).paused).toBe(true);
  });
  it('if costs rise, the agent switches offers before giving up', () => {
    const f = clone();
    f.economics.handlingPerAccepted = 60;
    expect(evaluateReadiness(f, plan().items).kind).toBe('no_campaign');
  });
});

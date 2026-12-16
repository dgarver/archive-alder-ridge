import { describe, expect, it } from 'vitest';
import {
  type Plan,
  allocate,
  audienceWaterfall,
  channelMultiplier,
  claimSignups,
  defaultPlan,
  demandSummary,
  downside,
  featuredEstimate,
  forecastPlan,
  nextStepEffects,
  offerComparison,
  qualificationSummary,
  recommendedOffer,
  resultRecommendation,
  simulateDay5,
  simulateResults,
  testSizeOptions,
  timeline,
} from '../../src/domain/calc';
import { FIXTURE, type Fixture } from '../../src/domain/fixture';
import { checkExpand, checkLaunch, evaluateReadiness, monitorActivity, planProblems } from '../../src/domain/guards';

const clone = (): Fixture => structuredClone(FIXTURE);
const offers = (on: Partial<Record<'b5' | 'b10' | 'b20', number>>): Plan['offers'] => ({
  b5: { included: 'b5' in on, weight: on.b5 ?? 1 },
  b10: { included: 'b10' in on, weight: on.b10 ?? 1 },
  b20: { included: 'b20' in on, weight: on.b20 ?? 1 },
});
const full = (p: Plan = defaultPlan(FIXTURE)): Plan => ({ ...p, testSize: 6736 });

describe('evidence', () => {
  it('summarizes demand and the supply gap', () => {
    const d = demandSummary(FIXTURE);
    expect(d).toMatchObject({ last30: 1240, prior30: 906, changePct: 37, projectedSessions: 1942, projectedSupply: 4, unmetJackets: 151, projectionTrend: 'holding' });
  });
  it('finds that relaxing cosmetic rejections recovers only about 3 jackets', () => {
    expect(qualificationSummary(FIXTURE)).toMatchObject({ rejected: 23, cosmetic: 6, recoverableThisSeason: 3 });
  });
  it('applies exclusions in order to reach 8,420 owners, 6,736 available after a 1,684 holdout', () => {
    const a = audienceWaterfall(FIXTURE);
    expect(a.steps.map((s) => s.remaining)).toEqual([9400, 8700, 8420]);
    expect([a.eligible, a.holdout, a.available]).toEqual([8420, 1684, 6736]);
    expect(testSizeOptions(FIXTURE).map((o) => o.owners)).toEqual([1684, 3368, 6736]);
  });
  it('the typical trade-in path fits the season', () => {
    expect(timeline(FIXTURE)).toMatchObject({ typicalDays: 20.2, fits: true });
  });
});

describe('forecast', () => {
  it('reproduces the original case for $10 by email to all 6,736 owners', () => {
    const fc = forecastPlan(FIXTURE, full());
    expect([fc.accepted, fc.sold, fc.contribution, fc.baseline.contribution, fc.lift]).toEqual([90, 72, 2636, 1112, 1524]);
    expect(fc.maxBonusSpend).toBe(1100);
  });
  it('the dashboard estimate is the recommended offer across all owners', () => {
    expect(featuredEstimate(FIXTURE)).toEqual({ cost: 1000, benefit: 1524, owners: 8420 });
  });
  it('recommends the $10 offer because it has the best net benefit', () => {
    expect(recommendedOffer(FIXTURE)).toBe('b10');
    const lifts = Object.fromEntries(offerComparison(FIXTURE, full()).map((o) => [o.id, o.lift]));
    expect(lifts.b10).toBeGreaterThan(lifts.b5);
    expect(lifts.b10).toBeGreaterThan(lifts.b20);
  });
  it('adding postcards makes the plan lose money; ads lower the benefit', () => {
    const email = forecastPlan(FIXTURE, full()).lift;
    expect(forecastPlan(FIXTURE, { ...full(), channels: { email: true, ads: true, mail: false } }).lift).toBeLessThan(email);
    expect(forecastPlan(FIXTURE, { ...full(), channels: { email: true, ads: false, mail: true } }).lift).toBeLessThan(0);
  });
  it('channel overlap: extra channels add 40% of their own effect', () => {
    expect(channelMultiplier(FIXTURE, { email: true, ads: true, mail: false })).toBeCloseTo(1.12);
    expect(channelMultiplier(FIXTURE, { email: false, ads: false, mail: false })).toBe(0);
  });
  it('downside: 55 of 90 sold underperforms doing nothing by $397', () => {
    expect(downside(FIXTURE, full())).toEqual({ accepted: 90, sold: 55, lift: -397 });
  });
  it('splits the audience by weight and keeps every owner', () => {
    const p = { ...full(), offers: offers({ b5: 1, b10: 2, b20: 1 }) };
    const split = allocate(p, 6736);
    expect(split.map((g) => g.owners)).toEqual([1684, 3368, 1684]);
    expect(split.reduce((a, g) => a + g.owners, 0)).toBe(6736);
  });
  it('responds to a cost change: higher handling cost turns the recommendation to no campaign', () => {
    const f = clone();
    expect(evaluateReadiness(f).kind).toBe('ready');
    f.economics.handlingPerAccepted = 45;
    // The $10 offer now loses money, but a cheaper offer still pays: the agent switches.
    expect(forecastPlan(f, full()).lift).toBeLessThan(0);
    expect(recommendedOffer(f)).toBe('b5');
    expect(evaluateReadiness(f).kind).toBe('ready');
    f.economics.handlingPerAccepted = 50;
    const r = evaluateReadiness(f);
    expect(r.kind).toBe('no_campaign');
    if (r.kind === 'no_campaign') expect(r.failing.join(' ')).toMatch(/not positive/);
  });
});

describe('simulation', () => {
  const plan = defaultPlan(FIXTURE);
  it('day 5 snapshot of the first 3,368 owners', () => {
    const s = simulateDay5(FIXTURE, plan, { initialOwners: 3368 });
    expect(s).toMatchObject({ delivered: 3317, opened: 1459, clicked: 202, signups: 32, shipped: 20, accepted: 6, projected: 48, projectedLow: 42, projectedHigh: 54, unsubscribed: 7 });
  });
  it('next steps: expanding adds more jackets than a reminder', () => {
    const e = nextStepEffects(FIXTURE, plan, { initialOwners: 3368, expandedOwners: 0, reminded: false }, 6736);
    expect(e).toEqual({ remaining: 3368, expandAdds: 46, remindAdds: 3 });
    expect(nextStepEffects(FIXTURE, plan, { initialOwners: 3368, expandedOwners: 0, reminded: false }, 3368).remaining).toBe(0);
  });
  it('day 45 after expanding to 6,736: compared with a holdout scaled by four', () => {
    const r = simulateResults(FIXTURE, plan, { initialOwners: 3368, expandedOwners: 3368, reminded: false });
    expect(r.factor).toBe(4);
    expect([r.accepted, r.sold, r.signups, r.bonusIssued, r.outreachContribution]).toEqual([94, 76, 102, 940, 2848]);
    expect(r.holdout.contribution).toBe(278);
    expect(r.incrementalContribution).toBe(1736);
    expect(r.perOwnerOutreach.toFixed(2)).toBe('0.42');
    expect(r.perOwnerHoldout.toFixed(2)).toBe('0.17');
    expect([r.incrementalAccepted, r.incrementalSales, r.incrementalArchiveFees]).toEqual([62, 52, 624]);
    expect(resultRecommendation(r, false).verdict).toBe('repeat');
  });
  it('without expanding, the holdout is scaled by two', () => {
    const r = simulateResults(FIXTURE, plan, { initialOwners: 3368, expandedOwners: 0, reminded: false });
    expect(r.factor).toBe(2);
    expect(r.incrementalContribution).toBe(871);
  });
  it('a multi-offer test picks the offer with the best value per owner', () => {
    const p = { ...plan, offers: offers({ b5: 1, b10: 1, b20: 1 }) };
    const r = simulateResults(FIXTURE, p, { initialOwners: 3368, expandedOwners: 3368, reminded: true });
    expect(r.best.id).toBe('b10');
    expect(resultRecommendation(r, true).headline).toMatch(/\$10 bonus worked best/);
  });
  it('a reminder adds jackets', () => {
    const base = simulateResults(FIXTURE, plan, { initialOwners: 3368, expandedOwners: 0, reminded: false });
    const reminded = simulateResults(FIXTURE, plan, { initialOwners: 3368, expandedOwners: 0, reminded: true });
    expect(reminded.accepted).toBeGreaterThan(base.accepted);
  });
});

describe('sign-up limit', () => {
  it('first come, first served; closes at the limit', () => {
    expect(claimSignups(100, 20, 110)).toEqual({ granted: 10, refused: 10, total: 110, closed: true });
    expect(claimSignups(110, 1, 110)).toMatchObject({ granted: 0, closed: true });
  });
});

describe('guards', () => {
  it('blocks on stale demand data and names the team', () => {
    const f = clone();
    f.case.demand.snapshotAgeMinutes = 24 * 60 + 1;
    const r = evaluateReadiness(f);
    expect(r.kind).toBe('blocked');
    if (r.kind === 'blocked') expect(r.blockers[0]).toMatchObject({ code: 'demand_snapshot', team: 'Data platform' });
  });
  it('blocks on unverified consent', () => {
    const f = clone();
    f.case.audience.consentVerified = false;
    const r = evaluateReadiness(f);
    expect(r.kind === 'blocked' && r.blockers.some((b) => b.code === 'consent')).toBe(true);
  });
  it('recommends no campaign when the season is too short', () => {
    const f = clone();
    f.case.season.sellingDaysRemaining = 15;
    expect(evaluateReadiness(f).kind).toBe('no_campaign');
  });
  it('plan problems: needs an offer, a channel and complete emails', () => {
    const p = defaultPlan(FIXTURE);
    expect(planProblems(FIXTURE, p)).toEqual([]);
    expect(planProblems(FIXTURE, { ...p, offers: offers({}) })).toContain('Choose at least one offer.');
    expect(planProblems(FIXTURE, { ...p, channels: { email: false, ads: false, mail: false } })).toContain('Choose at least one channel.');
    expect(planProblems(FIXTURE, { ...p, emails: { b10: { subject: ' ', body: 'x' } } })[0]).toMatch(/subject/);
  });
  it('launch: approved, unchanged, unsent and within the approved size only', () => {
    const p = defaultPlan(FIXTURE);
    const ok = { approvedVersion: 1, proposalVersion: 1, approvedMax: 6736, sendCount: 0 };
    expect(checkLaunch(FIXTURE, p, ok)).toEqual({ ok: true });
    expect(checkLaunch(FIXTURE, p, { ...ok, approvedVersion: null }).ok).toBe(false);
    expect(checkLaunch(FIXTURE, p, { ...ok, proposalVersion: 2 }).ok).toBe(false);
    expect(checkLaunch(FIXTURE, p, { ...ok, sendCount: 3368 }).ok).toBe(false);
    expect(checkLaunch(FIXTURE, full(p), { ...ok, approvedMax: 3368 }).ok).toBe(false);
  });
  it('expansion stays within the approved maximum and happens once', () => {
    expect(checkExpand(3368, 6736, false).ok).toBe(true);
    expect(checkExpand(3368, 3368, false).ok).toBe(false);
    expect(checkExpand(3368, 6736, true).ok).toBe(false);
    expect(checkExpand(3368, null, false).ok).toBe(false);
  });
  it('monitoring pauses on overspend, bad sends or contact after unsubscribe', () => {
    const ok = { signups: 32, signupLimit: 55, bonusCommitted: 320, maxBonusSpend: 550, duplicateContacts: 0, ineligibleSends: 0, unsubscribed: 7, contactsAfterUnsubscribe: 0 };
    expect(monitorActivity(ok).paused).toBe(false);
    expect(monitorActivity({ ...ok, bonusCommitted: 600 }).paused).toBe(true);
    expect(monitorActivity({ ...ok, duplicateContacts: 1 }).paused).toBe(true);
    expect(monitorActivity({ ...ok, contactsAfterUnsubscribe: 1 }).paused).toBe(true);
    expect(monitorActivity({ ...ok, signups: 55 }).signupsClosed).toBe(true);
  });
});

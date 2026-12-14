import { describe, expect, it } from 'vitest';
import {
  acceptanceRange,
  assignment,
  audienceWaterfall,
  claimReservations,
  creditExposure,
  forecast,
  normalizeCatalog,
  resultRecommendation,
  results,
  timeline,
} from '../../src/domain/calc';
import { FIXTURE, type Fixture } from '../../src/domain/fixture';
import { checkLaunch, evaluateReadiness, monitorActivity } from '../../src/domain/guards';

const clone = (): Fixture => structuredClone(FIXTURE);

describe('audience arithmetic', () => {
  it('applies exclusions sequentially to reach 8,420 eligible owners', () => {
    const a = audienceWaterfall(FIXTURE);
    expect(a.steps.map((s) => s.remaining)).toEqual([9400, 8700, 8420]);
    expect(a.eligible).toBe(8420);
  });
  it('assigns every eligible owner once: 6,736 outreach and 1,684 holdout (4:1)', () => {
    const a = assignment(FIXTURE);
    expect(a.valid).toBe(true);
    expect([a.outreach, a.holdout]).toEqual([6736, 1684]);
    expect(a.ratio).toBe(4);
  });
  it('flags an assignment that does not match the eligible audience', () => {
    const f = clone();
    f.audience.exclusions[0].count = 601;
    expect(assignment(f).valid).toBe(false);
  });
});

describe('catalog and timeline', () => {
  it('normalizes Medium/M and Large/L into four visible listings, none hidden', () => {
    const c = normalizeCatalog(FIXTURE);
    expect(c).toMatchObject({ eligible: 4, visible: 4, hidden: 0, bySize: { M: 2, L: 2 }, unresolved: [] });
  });
  it('typical path takes 20.2 of 45 days', () => {
    expect(timeline(FIXTURE)).toMatchObject({ typicalDays: 20.2, fits: true });
  });
});

describe('forecast', () => {
  it('forecasts 65–110 accepted jackets, rounded and capped', () => {
    expect(acceptanceRange(FIXTURE)).toMatchObject({ low: 65, high: 110, capped: true });
  });
  it('credit exposure is $1,100 extra and $4,400 total at the cap', () => {
    expect(creditExposure(FIXTURE)).toEqual({ perUnit: 40, maxExtraCredit: 1100, maxTotalCredit: 4400 });
  });
  it('no action $1,112, outreach $2,636, lift $1,524', () => {
    const fc = forecast(FIXTURE);
    expect(fc.noAction.contribution).toBe(1112);
    expect(fc.outreach.contribution).toBe(2636);
    expect(fc.lift).toBe(1524);
  });
  it('downside of 90 accepted but 55 sold underperforms by $397', () => {
    expect(forecast(FIXTURE).downsideLift).toBe(-397);
  });
});

describe('day 45 results', () => {
  const r = results(FIXTURE);
  it('computes contributions and per-owner values', () => {
    expect(r.outreach.contribution).toBe(2954);
    expect(r.holdout.contribution).toBe(278);
    expect(r.perOwnerOutreach.toFixed(2)).toBe('0.44');
    expect(r.perOwnerHoldout.toFixed(2)).toBe('0.17');
    expect(r.liftPerOwner).toBeCloseTo(0.2735, 4);
  });
  it('scales the holdout by four for incremental values', () => {
    expect(r.factor).toBe(4);
    expect(r.incrementalContribution).toBe(1842);
    expect(r.incrementalAccepted).toBe(64);
    expect(r.incrementalSales).toBe(54);
    expect(r.incrementalArchiveFees).toBe(648);
  });
  it('reports reservations, bonus and expiry', () => {
    expect([r.reservations, r.bonusIssued, r.expiredReservations]).toEqual([104, 960, 8]);
  });
  it('recommends repeating only when incremental contribution is positive', () => {
    expect(resultRecommendation(r.incrementalContribution).verdict).toBe('repeat');
    expect(resultRecommendation(-1).verdict).toBe('stop');
  });
});

describe('reservation cap', () => {
  it('grants first come, first served and closes new claims at the cap', () => {
    expect(claimReservations(100, 20, 110)).toEqual({ granted: 10, refused: 10, total: 110, closed: true });
    expect(claimReservations(110, 1, 110)).toMatchObject({ granted: 0, closed: true });
    expect(claimReservations(24, 0, 110)).toMatchObject({ total: 24, closed: false });
  });
  it('monitoring reports closed claims at the cap without pausing', () => {
    const m = monitorActivity(FIXTURE, { reservations: 110, bonusReserved: 1100, duplicateContacts: 0, ineligibleSends: 0, optOuts: 3, contactsAfterOptOut: 0 });
    expect(m.claimsClosed).toBe(true);
    expect(m.paused).toBe(false);
  });
});

describe('guards', () => {
  it('is ready at 0 intake units', () => {
    expect(evaluateReadiness(FIXTURE, 0).kind).toBe('ready');
  });
  it('holds outreach when 72 units are in intake', () => {
    const r = evaluateReadiness(FIXTURE, 72);
    expect(r).toMatchObject({ kind: 'held', units: 72, bySize: { M: 40, L: 32 } });
  });
  it('blocks on a stale inventory snapshot (older than 24 hours) and names the team', () => {
    const f = clone();
    f.intake.snapshotAgeMinutes = 24 * 60 + 1;
    const r = evaluateReadiness(f, 0);
    expect(r.kind).toBe('blocked');
    if (r.kind === 'blocked') expect(r.blockers[0]).toMatchObject({ code: 'inventory_snapshot', team: 'Resale Ops' });
  });
  it('blocks on a missing inventory snapshot', () => {
    const f = clone();
    f.intake.snapshotAgeMinutes = null;
    expect(evaluateReadiness(f, 0).kind).toBe('blocked');
  });
  it('blocks on an unresolved size mapping', () => {
    const f = clone();
    f.catalog.listings.push({ id: 'X', rawSizeLabel: 'M/L', indexed: true, visible: true });
    const r = evaluateReadiness(f, 0);
    expect(r.kind === 'blocked' && r.blockers.some((b) => b.code === 'size_mapping')).toBe(true);
  });
  it('blocks when permission (consent) is uncertain', () => {
    const f = clone();
    f.audience.consentVerified = false;
    const r = evaluateReadiness(f, 0);
    expect(r.kind === 'blocked' && r.blockers.some((b) => b.code === 'consent' && b.team === 'Alder Ridge CRM')).toBe(true);
  });
  it('recommends no campaign when the season is too short', () => {
    const f = clone();
    f.season.sellingDaysRemaining = 15;
    const r = evaluateReadiness(f, 0);
    expect(r.kind).toBe('no_campaign');
    if (r.kind === 'no_campaign') expect(r.failing[0]).toMatch(/20\.2 days/);
  });
  it('responds to a cost change: higher handling cost turns the lift negative and the recommendation to no campaign', () => {
    const f = clone();
    expect(evaluateReadiness(f, 0).kind).toBe('ready');
    f.economics.handlingPerAccepted = 45; // lift = 2,394 − 58 × handling
    expect(forecast(f).lift).toBe(2394 - 58 * 45);
    const r = evaluateReadiness(f, 0);
    expect(r.kind).toBe('no_campaign');
    if (r.kind === 'no_campaign') expect(r.failing.join(' ')).toMatch(/not positive/);
  });
  it('responds to a fixed campaign cost change', () => {
    const f = clone();
    f.economics.campaignFixedCost = 1700;
    expect(forecast(f).lift).toBe(-76);
    expect(evaluateReadiness(f, 0).kind).toBe('no_campaign');
  });
});

describe('launch guard', () => {
  const ok = { approvedVersion: 1, proposalVersion: 1, sendCount: 0, reservations: 0 };
  it('allows an approved, unchanged, unsent proposal', () => {
    expect(checkLaunch(FIXTURE, 0, ok)).toEqual({ ok: true });
  });
  it('rejects missing approval, changed version, recorded send and held intake', () => {
    expect(checkLaunch(FIXTURE, 0, { ...ok, approvedVersion: null }).ok).toBe(false);
    expect(checkLaunch(FIXTURE, 0, { ...ok, proposalVersion: 2 }).ok).toBe(false);
    expect(checkLaunch(FIXTURE, 0, { ...ok, sendCount: 6736 }).ok).toBe(false);
    expect(checkLaunch(FIXTURE, 72, ok).ok).toBe(false);
  });
});

describe('activity monitoring', () => {
  const day1 = { reservations: 24, bonusReserved: 240, duplicateContacts: 0, ineligibleSends: 0, optOuts: 0, contactsAfterOptOut: 0 };
  it('day one is clear', () => {
    expect(monitorActivity(FIXTURE, day1).paused).toBe(false);
  });
  it.each([
    ['excess spend', { bonusReserved: 1110 }],
    ['duplicate contact', { duplicateContacts: 1 }],
    ['ineligible contact', { ineligibleSends: 1 }],
    ['contact after opt-out', { contactsAfterOptOut: 1 }],
  ])('pauses on %s', (_, patch) => {
    expect(monitorActivity(FIXTURE, { ...day1, ...patch }).paused).toBe(true);
  });
});

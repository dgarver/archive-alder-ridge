import type { Fixture, ForecastScenario, Size } from './fixture';

/** Shared calculations. Every number shown on screen is derived here from the fixture. */

export function normalizeCatalog(f: Fixture) {
  const unresolved: string[] = [];
  const bySize: Record<Size, number> = { M: 0, L: 0 };
  let eligible = 0;
  let visible = 0;
  for (const l of f.catalog.listings) {
    const size = f.catalog.sizeMap[l.rawSizeLabel];
    if (!size) {
      unresolved.push(l.rawSizeLabel);
      continue;
    }
    eligible += 1;
    bySize[size] += 1;
    if (l.indexed && l.visible) visible += 1;
  }
  return { eligible, visible, hidden: eligible - visible, bySize, unresolved };
}

export interface AudienceStep {
  label: string;
  removed: number;
  remaining: number;
}

/** Exclusions are applied sequentially to distinct matching past buyers. */
export function audienceWaterfall(f: Fixture) {
  let remaining = f.audience.matchingPastBuyers;
  const steps: AudienceStep[] = [];
  for (const ex of f.audience.exclusions) {
    const removed = Math.min(ex.count, remaining);
    remaining -= removed;
    steps.push({ label: ex.label, removed, remaining });
  }
  return { start: f.audience.matchingPastBuyers, steps, eligible: remaining };
}

/** Frozen aggregate assignment: must account for every eligible owner exactly once. */
export function assignment(f: Fixture) {
  const eligible = audienceWaterfall(f).eligible;
  const { outreach, holdout, seed } = f.audience.assignment;
  return { eligible, outreach, holdout, seed, ratio: outreach / holdout, valid: outreach + holdout === eligible };
}

export function timeline(f: Fixture) {
  const { claimDays, shippingIntakeDays, sellingDaysRemaining } = f.season;
  const typicalDays = round1(claimDays + shippingIntakeDays + f.opening.medianDaysToSale);
  return { typicalDays, sellingDaysRemaining, slackDays: round1(sellingDaysRemaining - typicalDays), fits: typicalDays <= sellingDaysRemaining };
}

/** Gross accepted jackets in outreach, from assumed acceptance rates, rounded then capped. */
export function acceptanceRange(f: Fixture) {
  const owners = f.audience.assignment.outreach;
  const cap = f.offer.reservationCap;
  const rawLow = Math.round(owners * f.offer.acceptanceRateLow);
  const rawHigh = Math.round(owners * f.offer.acceptanceRateHigh);
  return { low: Math.min(rawLow, cap), high: Math.min(rawHigh, cap), rawHigh, capped: rawHigh > cap };
}

export function creditExposure(f: Fixture) {
  const cap = f.offer.reservationCap;
  const perUnit = f.offer.standardCredit + f.offer.bonus;
  return { perUnit, maxExtraCredit: cap * f.offer.bonus, maxTotalCredit: cap * perUnit };
}

export interface ContributionInput extends ForecastScenario {
  creditPerAccepted: number;
  campaignCost: number;
}

export interface ContributionBreakdown extends ContributionInput {
  unsold: number;
  netSalesValue: number;
  creditAndHandling: number;
  carrying: number;
  contribution: number;
}

/**
 * brand contribution = sold × (price − Archive fee) − accepted × (credit + handling)
 *                      − (accepted − sold) × carrying − campaign cost
 * Credit is expensed at face value; unsold items get zero residual proceeds.
 */
export function contribution(f: Fixture, s: ContributionInput): ContributionBreakdown {
  const e = f.economics;
  const netPerSale = e.pricePerSale * (1 - e.archiveFeeRate);
  const unsold = s.accepted - s.sold;
  const netSalesValue = s.sold * netPerSale;
  const creditAndHandling = s.accepted * (s.creditPerAccepted + e.handlingPerAccepted);
  const carrying = unsold * e.carryingPerUnsold;
  const value = netSalesValue - creditAndHandling - carrying - s.campaignCost;
  return { ...s, unsold, netSalesValue, creditAndHandling, carrying, contribution: Math.round(value * 100) / 100 };
}

const noCampaign = (f: Fixture, s: ForecastScenario): ContributionInput => ({
  ...s,
  creditPerAccepted: f.offer.standardCredit,
  campaignCost: 0,
});
const withCampaign = (f: Fixture, s: ForecastScenario): ContributionInput => ({
  ...s,
  creditPerAccepted: f.offer.standardCredit + f.offer.bonus,
  campaignCost: f.economics.campaignFixedCost,
});

export function forecast(f: Fixture) {
  const noAction = contribution(f, noCampaign(f, f.forecast.noAction));
  const outreach = contribution(f, withCampaign(f, f.forecast.outreach));
  const downside = contribution(f, withCampaign(f, f.forecast.downside));
  return {
    owners: f.audience.assignment.outreach,
    noAction,
    outreach,
    downside,
    lift: outreach.contribution - noAction.contribution,
    downsideLift: downside.contribution - noAction.contribution,
  };
}

export function results(f: Fixture) {
  const r = f.results;
  const { outreach: nOut, holdout: nHold } = f.audience.assignment;
  const factor = nOut / nHold;
  const outreach = contribution(f, withCampaign(f, r.outreach));
  const holdout = contribution(f, noCampaign(f, r.holdout));
  const perOwnerOutreach = outreach.contribution / nOut;
  const perOwnerHoldout = holdout.contribution / nHold;
  const incrementalSales = r.outreach.sold - factor * r.holdout.sold;
  const feePerSale = f.economics.pricePerSale * f.economics.archiveFeeRate;
  return {
    factor,
    owners: { outreach: nOut, holdout: nHold },
    outreach,
    holdout,
    perOwnerOutreach,
    perOwnerHoldout,
    liftPerOwner: perOwnerOutreach - perOwnerHoldout,
    incrementalContribution: Math.round(outreach.contribution - factor * holdout.contribution),
    incrementalAccepted: Math.round(r.outreach.accepted - factor * r.holdout.accepted),
    incrementalSales: Math.round(incrementalSales),
    incrementalArchiveFees: Math.round(incrementalSales * feePerSale),
    feePerSale,
    reservations: r.reservations,
    expiredReservations: r.reservations - r.outreach.accepted,
    bonusIssued: r.outreach.accepted * f.offer.bonus,
    medianDaysClaimToListing: r.medianDaysClaimToListing,
    managerMinutes: r.managerMinutes,
    manualBaselineMinutes: r.manualBaselineMinutes,
  };
}

export function resultRecommendation(incremental: number) {
  if (incremental > 0) {
    return {
      verdict: 'repeat' as const,
      headline: 'Repeat once before expanding.',
    };
  }
  return { verdict: 'stop' as const, headline: 'Do not repeat this offer as designed.' };
}

/** Reservation cap: first come, first served. New claims close at the cap; existing ones are honored. */
export function claimReservations(current: number, requested: number, cap: number) {
  const granted = Math.max(0, Math.min(requested, cap - current));
  const total = current + granted;
  return { granted, refused: requested - granted, total, closed: total >= cap };
}

function round1(n: number) {
  return Math.round(n * 10) / 10;
}

export const usd = (n: number, digits = 0) =>
  (n < 0 ? '−' : '') +
  '$' +
  Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const signedUsd = (n: number, digits = 0) => (n > 0 ? '+' : '') + usd(n, digits);
export const num = (n: number) => n.toLocaleString('en-US');

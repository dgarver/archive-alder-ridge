import type { ChannelId, Fixture, Offer, OfferId } from './fixture';

/** Shared calculations. Every number shown on screen is derived here from the fixture. */

/* ------------------------------------------------------------------ plan types */

export interface EmailCopy {
  subject: string;
  body: string;
}

export interface Plan {
  offers: Record<OfferId, { included: boolean; weight: number }>;
  channels: Record<ChannelId, boolean>;
  testSize: number;
  emails: Partial<Record<OfferId, EmailCopy>>;
}

export interface Run {
  initialOwners: number;
  expandedOwners: number;
  reminded: boolean;
}

/* -------------------------------------------------------------- formatting */

export const usd = (n: number, digits = 0) =>
  (n < 0 ? '−' : '') + '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const signedUsd = (n: number, digits = 0) => (n > 0 ? '+' : '') + usd(n, digits);
export const num = (n: number) => Math.round(n).toLocaleString('en-US');
export const pct = (n: number, digits = 0) => `${(n * 100).toFixed(digits)}%`;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const round1 = (n: number) => Math.round(n * 10) / 10;

/* ---------------------------------------------------------------- evidence */

export function demandSummary(f: Fixture) {
  const d = f.case.demand;
  const s = d.unmatchedSessions;
  const last30 = sum(s.slice(-4));
  const prior30 = sum(s.slice(-8, -4));
  const projectedSessions = sum(d.projectedSessions);
  const projectedSupply = sum(f.case.supply.projectedNewListings);
  const supplyLast4 = sum(f.case.supply.newListings.slice(-4));
  const supplyPrior4 = sum(f.case.supply.newListings.slice(-8, -4));
  const unmetJackets = Math.round(projectedSessions * d.sessionToSaleRate) - projectedSupply;
  return {
    last30,
    prior30,
    changePct: Math.round(((last30 - prior30) / prior30) * 100),
    projectedSessions,
    projectedSupply,
    supplyLast4,
    supplyPrior4,
    unmetJackets,
    projectionTrend: d.projectedSessions[d.projectedSessions.length - 1] >= s[s.length - 1] * 0.9 ? 'holding' : 'falling',
  };
}

export function qualificationSummary(f: Fixture) {
  const q = f.case.qualification;
  const rejected = q.submitted - q.accepted;
  const cosmetic = sum(q.reasons.filter((r) => r.cosmetic).map((r) => r.count));
  // Scale the cosmetic rejections in the window down to the remaining selling days.
  const recoverableThisSeason = Math.round((cosmetic * f.case.season.sellingDaysRemaining) / q.windowDays);
  return { ...q, rejected, rejectRate: rejected / q.submitted, cosmetic, recoverableThisSeason };
}

export function audienceWaterfall(f: Fixture) {
  const a = f.case.audience;
  let remaining = a.matchingPastBuyers;
  const steps = a.exclusions.map((ex) => {
    const removed = Math.min(ex.count, remaining);
    remaining -= removed;
    return { label: ex.label, removed, remaining };
  });
  const eligible = remaining;
  const available = eligible - a.holdout;
  return { start: a.matchingPastBuyers, steps, eligible, holdout: a.holdout, available };
}

export function testSizeOptions(f: Fixture) {
  const available = audienceWaterfall(f).available;
  return [0.25, 0.5, 1].map((share) => ({ share, owners: Math.round(available * share) }));
}

export function timeline(f: Fixture) {
  const s = f.case.season;
  const typicalDays = round1(s.claimDays + s.shippingIntakeDays + f.case.opening.medianDaysToSale);
  return { typicalDays, sellingDaysRemaining: s.sellingDaysRemaining, fits: typicalDays <= s.sellingDaysRemaining };
}

/* ----------------------------------------------------------------- economics */

export const offerById = (f: Fixture, id: OfferId) => f.offers.find((o) => o.id === id)!;
export const creditFor = (f: Fixture, o: Offer) => f.economics.standardCredit + o.bonus;

/** brand contribution = sold × (price − Archive fee) − accepted × (credit + handling) − unsold × carrying */
export function contribution(f: Fixture, accepted: number, sold: number, credit: number) {
  const e = f.economics;
  const netPerSale = e.pricePerSale * (1 - e.archiveFeeRate);
  return sold * netPerSale - accepted * (credit + e.handlingPerAccepted) - (accepted - sold) * e.carryingPerUnsold;
}

export function channelMultiplier(f: Fixture, channels: Record<ChannelId, boolean>) {
  const effects = f.channels.filter((c) => channels[c.id]).map((c) => c.effect).sort((a, b) => b - a);
  if (!effects.length) return 0;
  return effects[0] + f.channelOverlap * sum(effects.slice(1));
}

export function channelCost(f: Fixture, channels: Record<ChannelId, boolean>, owners: number) {
  return sum(f.channels.filter((c) => channels[c.id]).map((c) => c.fixedCost + c.perOwnerCost * owners));
}

export function includedOffers(plan: Plan): OfferId[] {
  return (Object.keys(plan.offers) as OfferId[]).filter((id) => plan.offers[id].included && plan.offers[id].weight > 0);
}

/** Splits owners across the included offers by weight; the last group takes the remainder. */
export function allocate(plan: Plan, owners: number): { id: OfferId; owners: number; share: number }[] {
  const ids = includedOffers(plan);
  const total = sum(ids.map((id) => plan.offers[id].weight));
  let left = owners;
  return ids.map((id, i) => {
    const share = plan.offers[id].weight / total;
    const n = i === ids.length - 1 ? left : Math.round(owners * share);
    left -= n;
    return { id, owners: n, share };
  });
}

export function baseline(f: Fixture, owners: number) {
  const b = f.economics.baseline;
  const accepted = Math.round(owners * b.acceptedPerOwner);
  const sold = Math.round(owners * b.soldPerOwner);
  return { owners, accepted, sold, unsold: accepted - sold, contribution: contribution(f, accepted, sold, f.economics.standardCredit) };
}

export interface GroupForecast {
  id: OfferId;
  owners: number;
  share: number;
  accepted: number;
  sold: number;
  signupLimit: number;
  bonusSpend: number;
  contribution: number;
}

export function forecastPlan(f: Fixture, plan: Plan, owners = plan.testSize, sellThroughOverride?: number) {
  const mult = channelMultiplier(f, plan.channels);
  const groups: GroupForecast[] = allocate(plan, owners).map((g) => {
    const offer = offerById(f, g.id);
    const accepted = Math.round(g.owners * offer.acceptRate * mult);
    const sold = Math.round(accepted * (sellThroughOverride ?? offer.sellThrough));
    return {
      ...g,
      accepted,
      sold,
      signupLimit: Math.round(accepted * f.economics.signupLimitFactor),
      bonusSpend: accepted * offer.bonus,
      contribution: contribution(f, accepted, sold, creditFor(f, offer)),
    };
  });
  const cost = channelCost(f, plan.channels, owners);
  const total = sum(groups.map((g) => g.contribution)) - cost;
  const base = baseline(f, owners);
  const accepted = sum(groups.map((g) => g.accepted));
  const sold = sum(groups.map((g) => g.sold));
  const bonusSpend = sum(groups.map((g) => g.bonusSpend));
  const maxBonusSpend = sum(groups.map((g) => g.signupLimit * offerById(f, g.id).bonus));
  return {
    owners,
    groups,
    accepted,
    sold,
    unsold: accepted - sold,
    channelCost: cost,
    bonusSpend,
    maxBonusSpend,
    campaignCost: cost + bonusSpend,
    contribution: total,
    baseline: base,
    lift: Math.round(total - base.contribution),
  };
}

export function downside(f: Fixture, plan: Plan) {
  const fc = forecastPlan(f, plan, plan.testSize, f.economics.downsideSellThrough);
  return { accepted: fc.accepted, sold: fc.sold, lift: fc.lift };
}

/** Each offer on its own, with the plan’s channels and test size: used to compare offers. */
export function offerComparison(f: Fixture, plan: Plan) {
  return f.offers.map((o) => {
    const solo: Plan = { ...plan, offers: soloOffers(o.id) };
    const fc = forecastPlan(f, solo);
    return { id: o.id, bonus: o.bonus, credit: creditFor(f, o), accepted: fc.accepted, sold: fc.sold, lift: fc.lift, campaignCost: fc.campaignCost };
  });
}

function soloOffers(id: OfferId): Plan['offers'] {
  return { b5: { included: id === 'b5', weight: 50 }, b10: { included: id === 'b10', weight: 50 }, b20: { included: id === 'b20', weight: 50 } };
}

/** The agent’s pick: the single email offer with the largest net benefit across all available owners. */
export function recommendedOffer(f: Fixture): OfferId {
  const all = audienceWaterfall(f).available;
  const ranked = f.offers
    .map((o) => ({ id: o.id, lift: forecastPlan(f, { ...defaultPlan(f), offers: soloOffers(o.id), testSize: all }).lift }))
    .sort((a, b) => b.lift - a.lift);
  return ranked[0].id;
}

export function defaultEmail(f: Fixture, id: OfferId): EmailCopy {
  const o = offerById(f, id);
  return {
    subject: 'Give your insulated jacket another season',
    body: `Still have your ${f.case.brand} insulated jacket in M or L? Sign up this week and earn $${creditFor(f, o)} in store credit when your jacket passes inspection. That includes a $${o.bonus} bonus. Spots are limited, one per person. Check eligibility and condition requirements before shipping.`,
  };
}

export function defaultPlan(f: Fixture): Plan {
  const options = testSizeOptions(f);
  return {
    offers: { b5: { included: false, weight: 50 }, b10: { included: true, weight: 50 }, b20: { included: false, weight: 50 } },
    channels: { email: true, ads: false, mail: false },
    testSize: options[1].owners,
    emails: {},
  };
}

export function emailFor(f: Fixture, plan: Plan, id: OfferId): EmailCopy {
  return plan.emails[id] ?? defaultEmail(f, id);
}

/** Dashboard figures for the featured case: the recommended offer by email to every available owner. */
export function featuredEstimate(f: Fixture) {
  const all = audienceWaterfall(f).available;
  const fc = forecastPlan(f, { ...defaultPlan(f), offers: soloOffers(recommendedOffer(f)), testSize: all });
  return { cost: fc.campaignCost, benefit: fc.lift, owners: audienceWaterfall(f).eligible };
}

/* --------------------------------------------------------------- simulation */

function groupOutcome(f: Fixture, plan: Plan, run: Run) {
  const s = f.simulation;
  const mult = channelMultiplier(f, plan.channels);
  const approvedLimits = new Map(forecastPlan(f, plan, run.initialOwners + run.expandedOwners).groups.map((g) => [g.id, g.signupLimit]));
  const initial = allocate(plan, run.initialOwners);
  const expanded = allocate(plan, run.expandedOwners);
  return initial.map((g, i) => {
    const offer = offerById(f, g.id);
    const rate = offer.acceptRate * mult * s.realizedVsForecast;
    const early = g.owners * rate * (run.reminded ? 1 + s.reminderLift : 1);
    const late = (expanded[i]?.owners ?? 0) * rate * s.lateCohortFactor;
    const limit = approvedLimits.get(g.id) ?? Infinity;
    const acceptedCap = Math.round(limit * f.economics.signupToAccepted);
    const accepted = Math.min(Math.round(early + late), acceptedCap);
    const sold = Math.round(accepted * offer.observed.sellThrough);
    const signups = Math.min(Math.round(accepted / f.economics.signupToAccepted), limit);
    return {
      id: g.id,
      bonus: offer.bonus,
      owners: g.owners + (expanded[i]?.owners ?? 0),
      accepted,
      sold,
      unsold: accepted - sold,
      signups,
      limitReached: signups >= limit,
      contribution: contribution(f, accepted, sold, creditFor(f, offer)),
    };
  });
}

/** Day-5 snapshot of the first cohort, plus a projection from the observed uptake. */
export function simulateDay5(f: Fixture, plan: Plan, run: Pick<Run, 'initialOwners'>) {
  const s = f.simulation;
  const firstOnly: Run = { initialOwners: run.initialOwners, expandedOwners: 0, reminded: false };
  const groups = groupOutcome(f, plan, firstOnly);
  const perOffer = allocate(plan, run.initialOwners).map((g, i) => {
    const offer = offerById(f, g.id);
    const delivered = Math.round(g.owners * s.delivered);
    const eventual = groups[i];
    return {
      id: g.id,
      bonus: offer.bonus,
      owners: g.owners,
      delivered,
      opened: Math.round(delivered * s.openRate),
      clicked: Math.round(delivered * offer.observed.clickRate),
      signups: Math.round(eventual.signups * s.day5.signupsShare),
      shipped: Math.round(eventual.signups * s.day5.shippedShare),
      accepted: Math.round(eventual.accepted * s.day5.acceptedShare),
      projectedAccepted: eventual.accepted,
    };
  });
  const t = (k: 'owners' | 'delivered' | 'opened' | 'clicked' | 'signups' | 'shipped' | 'accepted' | 'projectedAccepted') =>
    sum(perOffer.map((p) => p[k]));
  const delivered = t('delivered');
  const projected = t('projectedAccepted');
  const openedNotSignedUp = t('opened') - t('signups');
  return {
    perOffer,
    contacted: t('owners'),
    delivered,
    opened: t('opened'),
    clicked: t('clicked'),
    signups: t('signups'),
    shipped: t('shipped'),
    accepted: t('accepted'),
    unsubscribed: Math.round(delivered * s.unsubscribeRate),
    openRate: t('opened') / delivered,
    clickRate: t('clicked') / delivered,
    projected,
    projectedLow: Math.round(projected * (1 - s.projectionBand)),
    projectedHigh: Math.round(projected * (1 + s.projectionBand)),
    openedNotSignedUp,
    holdoutAccepted: s.holdout.day5Accepted,
    duplicateContacts: 0,
    ineligibleSends: 0,
  };
}

/** What expanding or reminding would add by day 45, used to explain the next steps. */
export function nextStepEffects(f: Fixture, plan: Plan, run: Run, approvedMax: number) {
  const now = sum(groupOutcome(f, plan, run).map((g) => g.accepted));
  const remaining = Math.max(0, approvedMax - run.initialOwners - run.expandedOwners);
  const expand = remaining > 0 ? sum(groupOutcome(f, plan, { ...run, expandedOwners: run.expandedOwners + remaining }).map((g) => g.accepted)) - now : 0;
  const remind = run.reminded ? 0 : sum(groupOutcome(f, plan, { ...run, reminded: true }).map((g) => g.accepted)) - now;
  return { remaining, expandAdds: expand, remindAdds: remind };
}

export function simulateResults(f: Fixture, plan: Plan, run: Run) {
  const s = f.simulation;
  const groups = groupOutcome(f, plan, run);
  const owners = run.initialOwners + run.expandedOwners;
  const reminderCost = run.reminded ? channelCost(f, { email: true, ads: false, mail: false }, 0) * 0.25 : 0;
  const cost = channelCost(f, plan.channels, owners) + reminderCost;
  const accepted = sum(groups.map((g) => g.accepted));
  const sold = sum(groups.map((g) => g.sold));
  const outreachContribution = Math.round(sum(groups.map((g) => g.contribution)) - cost);
  const holdout = {
    owners: f.case.audience.holdout,
    accepted: s.holdout.accepted,
    sold: s.holdout.sold,
    contribution: contribution(f, s.holdout.accepted, s.holdout.sold, f.economics.standardCredit),
  };
  const factor = owners / holdout.owners;
  const holdoutPerOwner = holdout.contribution / holdout.owners;
  const perGroup = groups.map((g) => {
    const share = g.owners / owners;
    const net = g.contribution - cost * share;
    return { ...g, net, perOwner: net / g.owners, incremental: Math.round(net - g.owners * holdoutPerOwner) };
  });
  const incrementalSales = sold - factor * holdout.sold;
  const feePerSale = f.economics.pricePerSale * f.economics.archiveFeeRate;
  const best = [...perGroup].sort((a, b) => b.perOwner - a.perOwner)[0];
  const signups = sum(groups.map((g) => g.signups));
  return {
    owners,
    groups: perGroup,
    best,
    accepted,
    sold,
    unsold: accepted - sold,
    signups,
    expiredSignups: signups - accepted,
    bonusIssued: sum(groups.map((g) => g.accepted * g.bonus)),
    campaignCost: cost,
    outreachContribution,
    holdout,
    factor,
    perOwnerOutreach: outreachContribution / owners,
    perOwnerHoldout: holdoutPerOwner,
    liftPerOwner: outreachContribution / owners - holdoutPerOwner,
    incrementalContribution: Math.round(outreachContribution - factor * holdout.contribution),
    incrementalAccepted: Math.round(accepted - factor * holdout.accepted),
    incrementalSales: Math.round(incrementalSales),
    incrementalArchiveFees: Math.round(Math.round(incrementalSales) * feePerSale),
    feePerSale,
    medianDaysClaimToListing: s.medianDaysClaimToListing,
    managerMinutes: s.managerMinutes,
    manualBaselineMinutes: s.manualBaselineMinutes,
  };
}

export function resultRecommendation(r: ReturnType<typeof simulateResults>, multipleOffers: boolean) {
  if (r.incrementalContribution <= 0) return { verdict: 'stop' as const, headline: 'Don’t repeat this campaign as designed.' };
  return {
    verdict: 'repeat' as const,
    headline: multipleOffers ? `The $${r.best.bonus} bonus worked best. Use it next time.` : 'It paid for itself. Try it on similar items.',
  };
}

/** Sign-up limit: first come, first served. New sign-ups close at the limit; existing ones are honored. */
export function claimSignups(current: number, requested: number, limit: number) {
  const granted = Math.max(0, Math.min(requested, limit - current));
  const total = current + granted;
  return { granted, refused: requested - granted, total, closed: total >= limit };
}

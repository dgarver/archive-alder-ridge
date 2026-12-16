import type { Category, ChannelId, Fixture, Item, Offer, OfferId } from './fixture';

/**
 * Shared calculations. Every number shown on screen is derived here from the fixture.
 * Internally values stay fractional across items; they are rounded only for display.
 */

/* ------------------------------------------------------------------ plan types */

export interface EmailCopy {
  subject: string;
  body: string;
  button: string;
}

export interface Plan {
  /** Item ids in the campaign. */
  items: string[];
  offers: Record<OfferId, { included: boolean; weight: number }>;
  channels: Record<ChannelId, boolean>;
  /** Share of the available owners (of the selected items) to start with. */
  testShare: number;
  emails: Partial<Record<OfferId, EmailCopy>>;
}

export interface Run {
  initialOwners: number;
  expandedOwners: number;
  reminded: boolean;
}

/* -------------------------------------------------------------- formatting */

export const usd = (n: number, digits = 0) => {
  const r = Number(n.toFixed(digits));
  return (r < 0 ? '−' : '') + '$' + Math.abs(r).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
};
export const signedUsd = (n: number, digits = 0) => (Number(n.toFixed(digits)) > 0 ? '+' : '') + usd(n, digits);
export const num = (n: number) => Math.round(n).toLocaleString('en-US');
export const pct = (n: number, digits = 0) => `${(n * 100).toFixed(digits)}%`;
export const compactUsd = (n: number) => {
  const a = Math.abs(n);
  const s = a >= 1000 ? `$${(a / 1000).toFixed(a >= 10000 ? 0 : 1)}k` : `$${Math.round(a)}`;
  return (n < 0 ? '−' : '') + s;
};
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const round1 = (n: number) => Math.round(n * 10) / 10;

/* ------------------------------------------------------------------ items */

export const itemById = (f: Fixture, id: string): Item => {
  const it = f.items.find((i) => i.id === id);
  if (!it) throw new Error(`Unknown item ${id}`);
  return it;
};
export const categoryOf = (f: Fixture, item: Item): Category => f.categories.find((c) => c.id === item.category)!;
export const itemsFor = (f: Fixture, ids: string[]) => f.items.filter((i) => ids.includes(i.id));

function seedOf(id: string) {
  let h = 7;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 9973;
  return h / 9973;
}

/** Weekly series for an item: authored for the featured jacket, generated from its parameters otherwise. */
export function itemSeries(f: Fixture, item: Item) {
  if (item.series) return item.series;
  const n = f.weeks.length;
  const seed = seedOf(item.id) * 6.28;
  const { now, growth, outlook } = item.demand;
  const sessions = Array.from({ length: n }, (_, k) => {
    const wiggle = k === n - 1 ? 0 : 0.05 * Math.sin(1.3 * k + seed);
    return Math.round(now * Math.pow(growth, (k - (n - 1)) / (n - 1)) * (1 + wiggle));
  });
  const projectedSessions = f.projectionWeeks.map((_, j) => {
    const step = j + 1;
    const trend = outlook === 'rise' ? 1 + 0.04 * step : outlook === 'fall' ? 1 - 0.09 * step : 1 + 0.02 * Math.sin(step + seed) - 0.01 * step;
    return Math.max(0, Math.round(now * trend));
  });
  const { start, now: sNow } = item.supply;
  const listings = Array.from({ length: n }, (_, k) => Math.max(0, Math.round(start + ((sNow - start) * k) / (n - 1) + 0.6 * Math.sin(2.1 * k + seed))));
  listings[n - 1] = sNow;
  const projectedListings = f.projectionWeeks.map((_, j) => Math.max(0, Math.round(sNow + 0.6 * Math.sin(1.7 * j + seed))));
  return { sessions, projectedSessions, listings, projectedListings };
}

export function itemDemand(f: Fixture, item: Item) {
  const s = itemSeries(f, item);
  const last30 = sum(s.sessions.slice(-4));
  const prior30 = sum(s.sessions.slice(-8, -4));
  const projectedSessions = sum(s.projectedSessions);
  const projectedSupply = sum(s.projectedListings);
  return {
    last30,
    prior30,
    changePct: Math.round(((last30 - prior30) / prior30) * 100),
    recent8: s.sessions.slice(-8),
    projectedSessions,
    projectedSupply,
    unmet: Math.max(0, Math.round(projectedSessions * f.demand.sessionToSaleRate) - projectedSupply),
  };
}

export function itemAudience(f: Fixture, item: Item) {
  let remaining = item.buyers;
  const steps = f.audience.exclusions.map((ex) => {
    const removed = Math.min(Math.round(item.buyers * ex.share), remaining);
    remaining -= removed;
    return { label: ex.label, removed, remaining };
  });
  const eligible = remaining;
  const holdout = Math.round(eligible * f.audience.holdoutShare);
  return { start: item.buyers, steps, eligible, holdout, available: eligible - holdout };
}

export function itemTiming(f: Fixture, item: Item) {
  const s = f.season;
  const pathDays = round1(s.claimDays + s.shippingIntakeDays + item.medianDaysToSale);
  return { pathDays, sellingDaysRemaining: item.sellingDaysRemaining, fits: pathDays <= item.sellingDaysRemaining };
}

/**
 * Ordinary trade-ins per eligible owner over the measurement window, without a campaign. Derived from the
 * item’s projected new supply, so eligible owners can only account for part of what the investigation projects.
 */
export function baselinePerOwner(f: Fixture, item: Item) {
  const eligible = itemAudience(f, item).eligible;
  if (!eligible) return 0;
  const windowScale = f.economics.measureDays / (f.projectionWeeks.length * 7);
  return (itemDemand(f, item).projectedSupply * f.economics.pastBuyerShareOfNewSupply * windowScale) / eligible;
}

export const standardCredit = (f: Fixture, item: Item) => Math.round(item.price * f.economics.standardCreditShare);
export const offerById = (f: Fixture, id: OfferId) => f.offers.find((o) => o.id === id)!;
export const creditFor = (f: Fixture, item: Item, o: Offer) => standardCredit(f, item) + o.bonus;

function seasonFactor(f: Fixture, item: Item) {
  return itemTiming(f, item).fits ? 1 : f.economics.offSeasonSellFactor;
}

/** brand contribution = sold × price × (1 − Archive fee) − accepted × (credit + handling) − unsold × carrying */
export function contribution(f: Fixture, item: Item, accepted: number, sold: number, credit: number) {
  const e = f.economics;
  return sold * item.price * (1 - e.archiveFeeRate) - accepted * (credit + e.handlingPerAccepted) - (accepted - sold) * e.carryingPerUnsold;
}

/* --------------------------------------------------------------- the set */

export function audienceFor(f: Fixture, ids: string[]) {
  const per = itemsFor(f, ids).map((i) => itemAudience(f, i));
  const start = sum(per.map((a) => a.start));
  let remaining = start;
  const steps = f.audience.exclusions.map((ex, k) => {
    const removed = sum(per.map((a) => a.steps[k].removed));
    remaining -= removed;
    return { label: ex.label, removed, remaining };
  });
  return {
    start,
    steps,
    eligible: sum(per.map((a) => a.eligible)),
    holdout: sum(per.map((a) => a.holdout)),
    available: sum(per.map((a) => a.available)),
  };
}

export function demandFor(f: Fixture, ids: string[]) {
  const items = itemsFor(f, ids);
  const n = f.weeks.length;
  const m = f.projectionWeeks.length;
  const series = items.map((i) => ({ item: i, s: itemSeries(f, i), d: itemDemand(f, i) }));
  const byCategory = f.categories
    .map((c) => {
      const mine = series.filter((x) => x.item.category === c.id);
      return {
        id: c.id,
        label: c.label,
        color: c.color,
        actual: Array.from({ length: n }, (_, k) => sum(mine.map((x) => x.s.sessions[k]))),
        projected: Array.from({ length: m }, (_, k) => sum(mine.map((x) => x.s.projectedSessions[k]))),
        count: mine.length,
      };
    })
    .filter((c) => c.count > 0);
  const listings = Array.from({ length: n }, (_, k) => sum(series.map((x) => x.s.listings[k])));
  const projectedListings = Array.from({ length: m }, (_, k) => sum(series.map((x) => x.s.projectedListings[k])));
  const last30 = sum(series.map((x) => x.d.last30));
  const prior30 = sum(series.map((x) => x.d.prior30));
  const sold = sum(items.map((i) => i.comparableSold));
  return {
    count: items.length,
    byCategory,
    listings,
    projectedListings,
    last30,
    prior30,
    changePct: prior30 ? Math.round(((last30 - prior30) / prior30) * 100) : 0,
    listedNow: sum(items.map((i) => i.listedNow)),
    projectedSessions: sum(series.map((x) => x.d.projectedSessions)),
    projectedSupply: sum(series.map((x) => x.d.projectedSupply)),
    unmet: sum(series.map((x) => x.d.unmet)),
    supplyLast4: sum(listings.slice(-4)),
    supplyPrior4: sum(listings.slice(-8, -4)),
    /** Median time to sale, weighted by comparable sales. */
    daysToSale: sold ? round1(sum(items.map((i) => i.medianDaysToSale * i.comparableSold)) / sold) : 0,
    comparableSold: sold,
    offSeason: items.filter((i) => !itemTiming(f, i).fits),
  };
}

export function qualificationFor(f: Fixture, ids: string[]) {
  const items = itemsFor(f, ids);
  const reasons = new Map<string, { label: string; count: number; cosmetic: boolean }>();
  let recoverable = 0;
  for (const it of items) {
    const rejected = it.intake.submitted - it.intake.accepted;
    for (const r of categoryOf(f, it).reasons) {
      const key = `${r.label}|${r.cosmetic}`;
      const prev = reasons.get(key) ?? { label: r.label, count: 0, cosmetic: r.cosmetic };
      prev.count += rejected * r.share;
      reasons.set(key, prev);
      if (r.cosmetic) recoverable += (rejected * r.share * Math.min(it.sellingDaysRemaining, 45)) / f.season.intakeWindowDays;
    }
  }
  const submitted = sum(items.map((i) => i.intake.submitted));
  const accepted = sum(items.map((i) => i.intake.accepted));
  const list = [...reasons.values()].map((r) => ({ ...r, count: Math.round(r.count) })).filter((r) => r.count > 0).sort((a, b) => b.count - a.count);
  return {
    windowDays: f.season.intakeWindowDays,
    submitted,
    accepted,
    rejected: submitted - accepted,
    reasons: list.slice(0, 6),
    cosmetic: sum(list.filter((r) => r.cosmetic).map((r) => r.count)),
    recoverableThisSeason: Math.round(recoverable),
  };
}

/* ----------------------------------------------------------------- economics */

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

export const availableFor = (f: Fixture, ids: string[]) => audienceFor(f, ids).available;
export const testSizeOf = (f: Fixture, plan: Plan) => Math.round(plan.testShare * availableFor(f, plan.items));

export const SIZE_PRESETS = [0.1, 0.25, 0.5, 1];

/** One cell per item and offer: owners spread across items in proportion to their available owners. */
interface Cell {
  item: Item;
  offer: Offer;
  owners: number;
  /** Accepted items per owner. */
  rate: number;
  sellThrough: number;
  credit: number;
}

function cells(f: Fixture, plan: Plan, owners: number): Cell[] {
  const items = itemsFor(f, plan.items);
  const avail = items.map((i) => itemAudience(f, i).available);
  const total = sum(avail);
  const mult = channelMultiplier(f, plan.channels);
  const split = allocate(plan, owners);
  if (!total || !owners) return [];
  return items.flatMap((item, k) =>
    split.map((g) => {
      const offer = offerById(f, g.id);
      return {
        item,
        offer,
        owners: (g.owners * avail[k]) / total,
        rate: offer.acceptRate * item.propensity * mult,
        sellThrough: item.sellThrough * offer.sellFactor * seasonFactor(f, item),
        credit: creditFor(f, item, offer),
      };
    }),
  );
}

function baselineFor(f: Fixture, ids: string[], owners: number) {
  const items = itemsFor(f, ids);
  const avail = items.map((i) => itemAudience(f, i).available);
  const total = sum(avail);
  let accepted = 0;
  let sold = 0;
  let contrib = 0;
  items.forEach((item, k) => {
    const o = total ? (owners * avail[k]) / total : 0;
    const a = o * baselinePerOwner(f, item);
    const s = a * item.sellThrough * seasonFactor(f, item) * f.economics.baselineSellRatio;
    accepted += a;
    sold += s;
    contrib += contribution(f, item, a, s, standardCredit(f, item));
  });
  return { owners, accepted: Math.round(accepted), sold: Math.round(sold), contribution: contrib };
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

export function forecastPlan(f: Fixture, plan: Plan, owners = testSizeOf(f, plan), sellFactor = 1) {
  const cs = cells(f, plan, owners);
  const groups: GroupForecast[] = allocate(plan, owners).map((g) => {
    const mine = cs.filter((c) => c.offer.id === g.id);
    const accepted = sum(mine.map((c) => c.owners * c.rate));
    const sold = sum(mine.map((c) => c.owners * c.rate * c.sellThrough * sellFactor));
    const contrib = sum(mine.map((c) => contribution(f, c.item, c.owners * c.rate, c.owners * c.rate * c.sellThrough * sellFactor, c.credit)));
    return {
      ...g,
      accepted,
      sold,
      signupLimit: Math.round(accepted * f.economics.signupLimitFactor),
      bonusSpend: accepted * offerById(f, g.id).bonus,
      contribution: contrib,
    };
  });
  const cost = channelCost(f, plan.channels, owners);
  const total = sum(groups.map((g) => g.contribution)) - cost;
  const base = baselineFor(f, plan.items, owners);
  const bonusSpend = sum(groups.map((g) => g.bonusSpend));
  const accepted = sum(groups.map((g) => g.accepted));
  const sold = sum(groups.map((g) => g.sold));
  return {
    owners,
    groups,
    accepted: Math.round(accepted),
    sold: Math.round(sold),
    unsold: Math.round(accepted) - Math.round(sold),
    channelCost: cost,
    bonusSpend: Math.round(bonusSpend),
    maxBonusSpend: sum(groups.map((g) => g.signupLimit * offerById(f, g.id).bonus)),
    campaignCost: Math.round(cost + bonusSpend),
    contribution: total,
    baseline: base,
    lift: Math.round(total - base.contribution),
  };
}

export function downside(f: Fixture, plan: Plan) {
  const fc = forecastPlan(f, plan, testSizeOf(f, plan), f.economics.downsideSellFactor);
  return { accepted: fc.accepted, sold: fc.sold, lift: fc.lift };
}

function soloOffers(id: OfferId): Plan['offers'] {
  return { b5: { included: id === 'b5', weight: 50 }, b10: { included: id === 'b10', weight: 50 }, b20: { included: id === 'b20', weight: 50 } };
}
const EMAIL_ONLY = { email: true, ads: false, mail: false };

/** Each offer on its own, with the plan’s items, channels and test size: used to compare offers. */
export function offerComparison(f: Fixture, plan: Plan) {
  return f.offers.map((o) => {
    const fc = forecastPlan(f, { ...plan, offers: soloOffers(o.id) });
    return { id: o.id, bonus: o.bonus, accepted: fc.accepted, sold: fc.sold, lift: fc.lift, campaignCost: fc.campaignCost };
  });
}

/** The agent’s pick for a set: the single email offer with the largest net benefit across all available owners. */
export function recommendedOffer(f: Fixture, ids: string[]): OfferId {
  const ranked = f.offers
    .map((o) => ({ id: o.id, lift: forecastPlan(f, { ...basePlan(ids), offers: soloOffers(o.id), testShare: 1 }).lift }))
    .sort((a, b) => b.lift - a.lift);
  return ranked[0].id;
}

function basePlan(ids: string[]): Plan {
  return { items: ids, offers: soloOffers('b10'), channels: EMAIL_ONLY, testShare: 0.25, emails: {} };
}

/* ---------------------------------------------------------------- portfolio */

/** Dashboard estimate for one item: the estimate offer, by email, to all of its available owners. */
export function itemEstimate(f: Fixture, item: Item) {
  const fc = forecastPlan(f, { ...basePlan([item.id]), offers: soloOffers(f.agent.estimateOffer), testShare: 1 });
  const aud = itemAudience(f, item);
  return { cost: fc.campaignCost, benefit: fc.lift, roi: fc.campaignCost ? fc.lift / fc.campaignCost : 0, accepted: fc.accepted, owners: aud.eligible };
}

export type Confidence = 'High' | 'Medium' | 'Low';

export function portfolio(f: Fixture) {
  const rows = f.items
    .map((item) => {
      const est = itemEstimate(f, item);
      const d = itemDemand(f, item);
      const t = itemTiming(f, item);
      const confidence: Confidence = !t.fits || est.roi < 0.4 ? 'Low' : est.roi >= 1.4 && d.changePct >= 15 ? 'High' : 'Medium';
      return { item, est, demand: d, timing: t, confidence, recommended: est.roi >= f.agent.roiThreshold };
    })
    .sort((a, b) => b.est.roi - a.est.roi);
  const rec = rows.filter((r) => r.recommended);
  const tot = (rs: typeof rows) => ({
    count: rs.length,
    cost: sum(rs.map((r) => r.est.cost)),
    benefit: sum(rs.map((r) => r.est.benefit)),
    accepted: sum(rs.map((r) => r.est.accepted)),
    owners: sum(rs.map((r) => r.est.owners)),
    unmet: sum(rs.map((r) => r.demand.unmet)),
  });
  let running = 0;
  const cumulative = rows.map((r) => (running += r.est.benefit));
  return { rows, recommendedIds: rec.map((r) => r.item.id), recommended: tot(rec), all: tot(rows), cumulative };
}

export function selectionTotals(f: Fixture, ids: string[]) {
  const rows = portfolio(f).rows.filter((r) => ids.includes(r.item.id));
  return { count: rows.length, cost: sum(rows.map((r) => r.est.cost)), benefit: sum(rows.map((r) => r.est.benefit)) };
}

/** Keeps the agent’s ranking order for any selection. */
export function orderIds(f: Fixture, ids: string[]) {
  return portfolio(f).rows.map((r) => r.item.id).filter((id) => ids.includes(id));
}

/* ------------------------------------------------------------------ messages */

export function defaultEmail(f: Fixture, id: OfferId): EmailCopy {
  const o = offerById(f, id);
  return {
    subject: `Earn a $${o.bonus} bonus and give your old gear a better home`,
    body: `A few ${f.brand} favorites are hard to find on our resale shop right now, and other customers are looking for them. Trade one in this week and we’ll give you store credit for it, plus a $${o.bonus} bonus on top.`,
    button: 'Start your trade-in',
  };
}

export function emailFor(f: Fixture, plan: Plan, id: OfferId): EmailCopy {
  return plan.emails[id] ?? defaultEmail(f, id);
}

/** The personalized block: the campaign items this owner bought, with the credit for each. */
export function emailItems(f: Fixture, ids: string[], id: OfferId) {
  const o = offerById(f, id);
  return itemsFor(f, ids).map((i) => ({ id: i.id, name: i.name, sizes: i.sizes, credit: creditFor(f, i, o) }));
}

export function defaultPlan(f: Fixture): Plan {
  const ids = portfolio(f).recommendedIds;
  return { ...basePlan(ids), offers: soloOffers(recommendedOffer(f, ids)) };
}

/* --------------------------------------------------------------- simulation */

interface Outcome {
  id: OfferId;
  bonus: number;
  owners: number;
  accepted: number;
  sold: number;
  unsold: number;
  signups: number;
  limitReached: boolean;
  contribution: number;
  byItem: { id: string; accepted: number; sold: number; contribution: number }[];
}

function groupOutcome(f: Fixture, plan: Plan, run: Run): Outcome[] {
  const s = f.simulation;
  const approved = forecastPlan(f, plan, run.initialOwners + run.expandedOwners);
  const initial = cells(f, plan, run.initialOwners);
  const expanded = cells(f, plan, run.expandedOwners);
  const initialSplit = allocate(plan, run.initialOwners);
  const expandedSplit = allocate(plan, run.expandedOwners);
  return initialSplit.map((g, gi) => {
    const offer = offerById(f, g.id);
    const mine = initial.filter((c) => c.offer.id === g.id);
    const later = expanded.filter((c) => c.offer.id === g.id);
    const perItem = mine.map((c) => {
      const late = later.find((x) => x.item.id === c.item.id);
      const early = c.owners * c.rate * s.realizedVsForecast * (run.reminded ? 1 + s.reminderLift : 1);
      const lateN = late ? late.owners * late.rate * s.realizedVsForecast * s.lateCohortFactor : 0;
      return { c, accepted: early + lateN };
    });
    const raw = sum(perItem.map((p) => p.accepted));
    const limit = approved.groups.find((x) => x.id === g.id)?.signupLimit ?? Infinity;
    const cap = Math.round(limit * f.economics.signupToAccepted);
    const scale = raw > cap ? cap / raw : 1;
    const byItem = perItem.map(({ c, accepted }) => {
      const a = accepted * scale;
      const sold = a * c.item.sellThrough * seasonFactor(f, c.item) * offer.observed.sellFactor;
      return { id: c.item.id, accepted: a, sold, contribution: contribution(f, c.item, a, sold, c.credit) };
    });
    const accepted = Math.round(sum(byItem.map((b) => b.accepted)));
    const sold = Math.round(sum(byItem.map((b) => b.sold)));
    const signups = Math.min(Math.round(accepted / f.economics.signupToAccepted), limit);
    return {
      id: g.id,
      bonus: offer.bonus,
      owners: g.owners + (expandedSplit[gi]?.owners ?? 0),
      accepted,
      sold,
      unsold: accepted - sold,
      signups,
      limitReached: signups >= limit,
      contribution: sum(byItem.map((b) => b.contribution)),
      byItem,
    };
  });
}

/** Holdout outcomes follow the no-campaign baseline on the held-out owners. */
function holdoutFor(f: Fixture, ids: string[]) {
  const owners = audienceFor(f, ids).holdout;
  let accepted = 0;
  let sold = 0;
  let contrib = 0;
  for (const item of itemsFor(f, ids)) {
    const h = itemAudience(f, item).holdout;
    const a = h * baselinePerOwner(f, item);
    const s = a * item.sellThrough * seasonFactor(f, item) * f.economics.baselineSellRatio;
    accepted += a;
    sold += s;
    contrib += contribution(f, item, a, s, standardCredit(f, item));
  }
  return { owners, accepted: Math.round(accepted), sold: Math.round(sold), contribution: contrib, rawAccepted: accepted, rawSold: sold };
}

/** Day-5 snapshot of the first cohort, plus a projection from the observed uptake. */
export function simulateDay5(f: Fixture, plan: Plan, run: Pick<Run, 'initialOwners'>) {
  const s = f.simulation;
  const groups = groupOutcome(f, plan, { initialOwners: run.initialOwners, expandedOwners: 0, reminded: false });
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
    openRate: delivered ? t('opened') / delivered : 0,
    clickRate: delivered ? t('clicked') / delivered : 0,
    projected,
    projectedLow: Math.round(projected * (1 - s.projectionBand)),
    projectedHigh: Math.round(projected * (1 + s.projectionBand)),
    openedNotSignedUp: t('opened') - t('signups'),
    holdoutAccepted: Math.round(holdoutFor(f, plan.items).rawAccepted * s.holdoutDay5Share),
    duplicateContacts: 0,
    ineligibleSends: 0,
  };
}

/** What expanding or reminding would add by day 45, used to explain the next steps. */
export function nextStepEffects(f: Fixture, plan: Plan, run: Run, approvedMax: number) {
  const total = (r: Run) => sum(groupOutcome(f, plan, r).map((g) => g.accepted));
  const now = total(run);
  const remaining = Math.max(0, approvedMax - run.initialOwners - run.expandedOwners);
  const expand = remaining > 0 ? total({ ...run, expandedOwners: run.expandedOwners + remaining }) - now : 0;
  const remind = run.reminded ? 0 : total({ ...run, reminded: true }) - now;
  return { remaining, expandAdds: expand, remindAdds: remind };
}

export function simulateResults(f: Fixture, plan: Plan, run: Run) {
  const s = f.simulation;
  const groups = groupOutcome(f, plan, run);
  const owners = run.initialOwners + run.expandedOwners;
  const reminderCost = run.reminded ? channelCost(f, EMAIL_ONLY, owners) * 0.25 : 0;
  const cost = channelCost(f, plan.channels, owners) + reminderCost;
  const accepted = sum(groups.map((g) => g.accepted));
  const sold = sum(groups.map((g) => g.sold));
  const outreachContribution = Math.round(sum(groups.map((g) => g.contribution)) - cost);
  const holdout = holdoutFor(f, plan.items);
  const factor = owners / holdout.owners;
  const holdoutPerOwner = holdout.contribution / holdout.owners;
  const perGroup = groups.map((g) => {
    const share = g.owners / owners;
    const net = g.contribution - cost * share;
    return { ...g, net, perOwner: net / g.owners, incremental: Math.round(net - g.owners * holdoutPerOwner) };
  });
  const byItem = itemsFor(f, plan.items)
    .map((item) => {
      const parts = groups.flatMap((g) => g.byItem.filter((b) => b.id === item.id));
      return { id: item.id, name: item.name, category: item.category, accepted: Math.round(sum(parts.map((p) => p.accepted))), sold: Math.round(sum(parts.map((p) => p.sold))) };
    })
    .sort((a, b) => b.accepted - a.accepted);
  const incrementalSales = sold - factor * holdout.rawSold;
  const avgPrice = sold ? sum(groups.flatMap((g) => g.byItem.map((b) => b.sold * itemById(f, b.id).price))) / sum(groups.flatMap((g) => g.byItem.map((b) => b.sold))) : 0;
  const best = [...perGroup].sort((a, b) => b.perOwner - a.perOwner)[0];
  const signups = sum(groups.map((g) => g.signups));
  return {
    owners,
    groups: perGroup,
    byItem,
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
    incrementalContribution: Math.round(outreachContribution - factor * holdout.contribution),
    incrementalAccepted: Math.round(accepted - factor * holdout.rawAccepted),
    incrementalSales: Math.round(incrementalSales),
    incrementalArchiveFees: Math.round(incrementalSales * avgPrice * f.economics.archiveFeeRate),
    medianDaysClaimToListing: s.medianDaysClaimToListing,
    managerMinutes: s.managerMinutes,
    manualBaselineMinutes: s.manualBaselineMinutes,
  };
}

export function resultRecommendation(r: ReturnType<typeof simulateResults>, multipleOffers: boolean) {
  if (r.incrementalContribution <= 0) return { verdict: 'stop' as const, headline: 'Don’t repeat this campaign as designed.' };
  return {
    verdict: 'repeat' as const,
    headline: multipleOffers ? `The $${r.best.bonus} bonus worked best. Use it next time.` : 'It paid for itself. Keep these items in next week’s run.',
  };
}

/** Sign-up limit: first come, first served. New sign-ups close at the limit; existing ones are honored. */
export function claimSignups(current: number, requested: number, limit: number) {
  const granted = Math.max(0, Math.min(requested, limit - current));
  const total = current + granted;
  return { granted, refused: requested - granted, total, closed: total >= limit };
}

/**
 * The single typed fixture for the demo. Everything here is SYNTHETIC and illustrative.
 * The brand (Alder Ridge) is fictional. No number here represents Archive performance.
 *
 * The demo is seen through one Archive customer, Alder Ridge. The agent runs weekly over the
 * brand's resale catalog and ranks items where demand outruns supply.
 */

export type ItemArt = 'puffer' | 'shell' | 'sweater' | 'bib' | 'shoe';
export type CategoryId = 'outerwear' | 'knitwear' | 'footwear' | 'kids';
export type OfferId = 'b5' | 'b10' | 'b20';
export type ChannelId = 'email' | 'ads' | 'mail';

export interface Category {
  id: CategoryId;
  label: string;
  /** Validated categorical hue (see Charts.tsx). */
  color: string;
  /** Inspection rejection reasons for this category, with their usual share of rejections. */
  reasons: { label: string; share: number; cosmetic: boolean }[];
}

export interface Item {
  id: string;
  name: string;
  category: CategoryId;
  sizes: string;
  art: ItemArt;
  color: string;
  /** Typical resale price. */
  price: number;
  /** Share of accepted items that sell inside the window, when the season allows. */
  sellThrough: number;
  /** How likely an owner is to trade this item in, relative to the women’s insulated jacket (1.0). */
  propensity: number;
  /** Past buyers of the item in the listed sizes, before exclusions. */
  buyers: number;
  listedNow: number;
  medianDaysToSale: number;
  comparableSold: number;
  /** Selling days left in this item’s season. */
  sellingDaysRemaining: number;
  /** Weekly unmatched sessions: the latest week, and the ratio of the latest week to 12 weeks ago. */
  demand: { now: number; growth: number; outlook: 'hold' | 'fall' | 'rise' };
  /** Weekly new listings: 12 weeks ago and now. */
  supply: { start: number; now: number };
  /** Trade-ins submitted and accepted in the last 90 days. */
  intake: { submitted: number; accepted: number };
  /** The agent’s one-line read of this item. */
  reason: string;
  /** Explicit weekly series, used for the featured jacket so its numbers stay exact. */
  series?: { sessions: number[]; projectedSessions: number[]; listings: number[]; projectedListings: number[] };
}

export interface Offer {
  id: OfferId;
  bonus: number;
  /** Assumed accepted items per contacted owner, by email alone, at propensity 1.0. */
  acceptRate: number;
  /** Multiplier on an item’s sell-through: bigger bonuses pull in slightly worse items. */
  sellFactor: number;
  /** Simulated outcomes used for the day-5 snapshot and day-45 results. */
  observed: { clickRate: number; sellFactor: number };
}

export interface Channel {
  id: ChannelId;
  label: string;
  detail: string;
  /** Effect of this channel on its own, relative to email alone (1.0). */
  effect: number;
  fixedCost: number;
  perOwnerCost: number;
}

export type PastRunStatus = 'running' | 'measured' | 'skipped';

export interface PastRun {
  week: string;
  focus: string;
  items: number;
  offer: string;
  status: PastRunStatus;
  day?: number;
  contacted?: number;
  accepted?: number;
  projected?: [number, number];
  net?: number;
  note: string;
  action?: { label: string; done: string };
}

const OUTERWEAR_REASONS = [
  { label: 'Stains or tears', share: 0.48, cosmetic: false },
  { label: 'Clumped insulation', share: 0.26, cosmetic: false },
  { label: 'Missing care label', share: 0.17, cosmetic: true },
  { label: 'Light pilling', share: 0.09, cosmetic: true },
];

export const FIXTURE = {
  brand: 'Alder Ridge',

  agent: {
    itemsReviewed: 386,
    reviewedAt: 'Mon, Dec 14 · 7:40 a.m.',
    week: 'Dec 14',
    nextRun: 'Mon, Dec 21',
    /** The cut line: recommend items that return at least this much net benefit per $1 spent. */
    roiThreshold: 1,
    /** Dashboard estimates assume this offer, by email, to every available owner. */
    estimateOffer: 'b10' as OfferId,
  },

  categories: [
    { id: 'outerwear', label: 'Outerwear', color: '#B4501E', reasons: OUTERWEAR_REASONS },
    {
      id: 'knitwear',
      label: 'Knitwear and fleece',
      color: '#2F72C8',
      reasons: [
        { label: 'Holes or moth damage', share: 0.45, cosmetic: false },
        { label: 'Stretched or felted', share: 0.25, cosmetic: false },
        { label: 'Light pilling', share: 0.2, cosmetic: true },
        { label: 'Missing care label', share: 0.1, cosmetic: true },
      ],
    },
    {
      id: 'footwear',
      label: 'Footwear',
      color: '#C08A00',
      reasons: [
        { label: 'Worn-through soles', share: 0.5, cosmetic: false },
        { label: 'Odor', share: 0.2, cosmetic: false },
        { label: 'Scuffs', share: 0.2, cosmetic: true },
        { label: 'Missing laces', share: 0.1, cosmetic: true },
      ],
    },
    {
      id: 'kids',
      label: 'Kids',
      color: '#1F8A70',
      reasons: [
        { label: 'Stains or tears', share: 0.55, cosmetic: false },
        { label: 'Broken zipper', share: 0.2, cosmetic: false },
        { label: 'Faded color', share: 0.15, cosmetic: true },
        { label: 'Missing care label', share: 0.1, cosmetic: true },
      ],
    },
  ] as Category[],

  /** Week labels: weeks ending on these Sundays, then the projection. */
  weeks: ['Sep 27', 'Oct 4', 'Oct 11', 'Oct 18', 'Oct 25', 'Nov 1', 'Nov 8', 'Nov 15', 'Nov 22', 'Nov 29', 'Dec 6', 'Dec 13'],
  projectionWeeks: ['Dec 20', 'Dec 27', 'Jan 3', 'Jan 10', 'Jan 17', 'Jan 24'],

  items: [
    {
      id: 'w-insulated',
      name: 'Women’s insulated jacket',
      category: 'outerwear',
      sizes: 'M, L',
      art: 'puffer',
      color: '#B4501E',
      price: 120,
      sellThrough: 0.8,
      propensity: 1,
      buyers: 10000,
      listedNow: 4,
      medianDaysToSale: 3.2,
      comparableSold: 50,
      sellingDaysRemaining: 45,
      demand: { now: 323, growth: 2.15, outlook: 'hold' },
      supply: { start: 7, now: 0 },
      intake: { submitted: 61, accepted: 38 },
      reason: 'Demand doubled since October, new supply is nearly zero and these sell in about 3 days.',
      series: {
        sessions: [150, 162, 171, 188, 205, 214, 236, 251, 296, 305, 316, 323],
        projectedSessions: [328, 334, 330, 322, 318, 310],
        listings: [7, 6, 6, 5, 4, 4, 3, 3, 2, 1, 1, 0],
        projectedListings: [1, 1, 1, 0, 1, 0],
      },
    },
    {
      id: 'w-long-down',
      name: 'Women’s long down coat',
      category: 'outerwear',
      sizes: 'S, M',
      art: 'puffer',
      color: '#3A3440',
      price: 165,
      sellThrough: 0.8,
      propensity: 0.85,
      buyers: 5600,
      listedNow: 2,
      medianDaysToSale: 3.6,
      comparableSold: 31,
      sellingDaysRemaining: 45,
      demand: { now: 182, growth: 2.2, outlook: 'hold' },
      supply: { start: 4, now: 0 },
      intake: { submitted: 29, accepted: 19 },
      reason: 'High resale price and almost nothing listed. Each trade-in is worth a lot.',
    },
    {
      id: 'm-insulated-parka',
      name: 'Men’s insulated parka',
      category: 'outerwear',
      sizes: 'L',
      art: 'puffer',
      color: '#4A5A44',
      price: 150,
      sellThrough: 0.78,
      propensity: 0.9,
      buyers: 7200,
      listedNow: 3,
      medianDaysToSale: 4.1,
      comparableSold: 38,
      sellingDaysRemaining: 45,
      demand: { now: 214, growth: 1.9, outlook: 'hold' },
      supply: { start: 5, now: 1 },
      intake: { submitted: 40, accepted: 26 },
      reason: 'Rising demand and a large owner base. Supply has fallen for two months.',
    },
    {
      id: 'w-snow-boot',
      name: 'Women’s snow boot',
      category: 'footwear',
      sizes: '8',
      art: 'shoe',
      color: '#3B3330',
      price: 115,
      sellThrough: 0.8,
      propensity: 0.95,
      buyers: 4600,
      listedNow: 3,
      medianDaysToSale: 2.9,
      comparableSold: 27,
      sellingDaysRemaining: 60,
      demand: { now: 158, growth: 2.0, outlook: 'hold' },
      supply: { start: 4, now: 1 },
      intake: { submitted: 22, accepted: 15 },
      reason: 'Demand doubled with the first snow, and boots hold their value.',
    },
    {
      id: 'm-down-jacket',
      name: 'Men’s down jacket',
      category: 'outerwear',
      sizes: 'XL',
      art: 'puffer',
      color: '#2F4A6B',
      price: 130,
      sellThrough: 0.8,
      propensity: 0.95,
      buyers: 4900,
      listedNow: 3,
      medianDaysToSale: 3.5,
      comparableSold: 29,
      sellingDaysRemaining: 45,
      demand: { now: 148, growth: 1.6, outlook: 'hold' },
      supply: { start: 4, now: 1 },
      intake: { submitted: 24, accepted: 16 },
      reason: 'Steady growth in XL, where supply is always thin.',
    },
    {
      id: 'w-ski-shell',
      name: 'Women’s ski shell',
      category: 'outerwear',
      sizes: 'M',
      art: 'shell',
      color: '#5A3E6E',
      price: 140,
      sellThrough: 0.76,
      propensity: 0.8,
      buyers: 3800,
      listedNow: 2,
      medianDaysToSale: 4.4,
      comparableSold: 18,
      sellingDaysRemaining: 60,
      demand: { now: 128, growth: 1.8, outlook: 'rise' },
      supply: { start: 3, now: 0 },
      intake: { submitted: 14, accepted: 9 },
      reason: 'Ski season is just starting, and the long window gives trade-ins time to sell.',
    },
    {
      id: 'm-hiking-boot',
      name: 'Men’s hiking boot',
      category: 'footwear',
      sizes: '10, 10.5',
      art: 'shoe',
      color: '#5C3B24',
      price: 125,
      sellThrough: 0.8,
      propensity: 0.85,
      buyers: 6200,
      listedNow: 4,
      medianDaysToSale: 3.9,
      comparableSold: 33,
      sellingDaysRemaining: 60,
      demand: { now: 171, growth: 1.45, outlook: 'hold' },
      supply: { start: 5, now: 2 },
      intake: { submitted: 30, accepted: 19 },
      reason: 'Consistent demand in the two most common sizes.',
    },
    {
      id: 'w-sherpa',
      name: 'Women’s sherpa fleece',
      category: 'knitwear',
      sizes: 'M',
      art: 'sweater',
      color: '#B9AE9C',
      price: 100,
      sellThrough: 0.82,
      propensity: 1.05,
      buyers: 7400,
      listedNow: 3,
      medianDaysToSale: 2.6,
      comparableSold: 44,
      sellingDaysRemaining: 50,
      demand: { now: 192, growth: 1.7, outlook: 'hold' },
      supply: { start: 6, now: 2 },
      intake: { submitted: 36, accepted: 25 },
      reason: 'Sells fastest of anything here, though the margin per item is modest.',
    },
    {
      id: 'm-flannel-lined',
      name: 'Men’s flannel-lined jacket',
      category: 'outerwear',
      sizes: 'L',
      art: 'puffer',
      color: '#8A5A2E',
      price: 120,
      sellThrough: 0.8,
      propensity: 0.85,
      buyers: 4400,
      listedNow: 5,
      medianDaysToSale: 4.2,
      comparableSold: 22,
      sellingDaysRemaining: 45,
      demand: { now: 112, growth: 1.5, outlook: 'hold' },
      supply: { start: 4, now: 1 },
      intake: { submitted: 19, accepted: 12 },
      reason: 'Demand is up, and the few that are listed sell within a week.',
    },
    {
      id: 'w-hiking-boot',
      name: 'Women’s hiking boot',
      category: 'footwear',
      sizes: '7.5',
      art: 'shoe',
      color: '#7A4A2A',
      price: 120,
      sellThrough: 0.78,
      propensity: 0.85,
      buyers: 5000,
      listedNow: 5,
      medianDaysToSale: 4.0,
      comparableSold: 24,
      sellingDaysRemaining: 60,
      demand: { now: 121, growth: 1.3, outlook: 'hold' },
      supply: { start: 4, now: 2 },
      intake: { submitted: 21, accepted: 14 },
      reason: 'Real but slower-growing demand. Clears the bar by a small margin.',
    },
    {
      id: 'm-wool-crew',
      name: 'Men’s wool crewneck',
      category: 'knitwear',
      sizes: 'M',
      art: 'sweater',
      color: '#6E2E2E',
      price: 110,
      sellThrough: 0.8,
      propensity: 0.95,
      buyers: 5100,
      listedNow: 5,
      medianDaysToSale: 3.4,
      comparableSold: 26,
      sellingDaysRemaining: 50,
      demand: { now: 141, growth: 1.35, outlook: 'hold' },
      supply: { start: 5, now: 2 },
      intake: { submitted: 25, accepted: 16 },
      reason: 'Holiday demand is lifting knitwear. Supply is flat.',
    },
    {
      id: 'kids-insulated',
      name: 'Kids’ insulated jacket',
      category: 'kids',
      sizes: '6, 7',
      art: 'puffer',
      color: '#D07A2E',
      price: 95,
      sellThrough: 0.85,
      propensity: 1.1,
      buyers: 5200,
      listedNow: 3,
      medianDaysToSale: 2.5,
      comparableSold: 35,
      sellingDaysRemaining: 40,
      demand: { now: 139, growth: 2.4, outlook: 'fall' },
      supply: { start: 5, now: 2 },
      intake: { submitted: 33, accepted: 22 },
      reason: 'Kids outgrow these every year, so owners are willing to trade. Lower price limits the return.',
    },
    {
      id: 'm-rain-shell',
      name: 'Men’s rain shell',
      category: 'outerwear',
      sizes: 'L, XL',
      art: 'shell',
      color: '#3F5E6E',
      price: 105,
      sellThrough: 0.72,
      propensity: 0.95,
      buyers: 8200,
      listedNow: 9,
      medianDaysToSale: 5.1,
      comparableSold: 41,
      sellingDaysRemaining: 90,
      demand: { now: 231, growth: 1.2, outlook: 'hold' },
      supply: { start: 5, now: 4 },
      intake: { submitted: 44, accepted: 29 },
      reason: 'Large owner base and steady demand, but supply isn’t short enough to clear the bar.',
    },
    {
      id: 'w-fisherman',
      name: 'Women’s fisherman sweater',
      category: 'knitwear',
      sizes: 'S',
      art: 'sweater',
      color: '#C9B48A',
      price: 85,
      sellThrough: 0.74,
      propensity: 0.9,
      buyers: 3300,
      listedNow: 6,
      medianDaysToSale: 4.6,
      comparableSold: 15,
      sellingDaysRemaining: 50,
      demand: { now: 103, growth: 1.07, outlook: 'hold' },
      supply: { start: 3, now: 2 },
      intake: { submitted: 13, accepted: 8 },
      reason: 'Real demand, but a small owner base limits how much a campaign could unlock.',
    },
    {
      id: 'w-down-vest',
      name: 'Women’s down vest',
      category: 'outerwear',
      sizes: 'S, M',
      art: 'puffer',
      color: '#7A8B6F',
      price: 70,
      sellThrough: 0.75,
      propensity: 1.1,
      buyers: 6800,
      listedNow: 6,
      medianDaysToSale: 3.8,
      comparableSold: 30,
      sellingDaysRemaining: 45,
      demand: { now: 118, growth: 1.4, outlook: 'fall' },
      supply: { start: 5, now: 3 },
      intake: { submitted: 31, accepted: 21 },
      reason: 'Owners would trade, but the bonus eats most of the margin at this price.',
    },
    {
      id: 'w-merino',
      name: 'Women’s merino quarter-zip',
      category: 'knitwear',
      sizes: 'S',
      art: 'sweater',
      color: '#4B5A7A',
      price: 70,
      sellThrough: 0.72,
      propensity: 0.9,
      buyers: 4300,
      listedNow: 7,
      medianDaysToSale: 4.8,
      comparableSold: 19,
      sellingDaysRemaining: 50,
      demand: { now: 82, growth: 1.1, outlook: 'hold' },
      supply: { start: 3, now: 3 },
      intake: { submitted: 16, accepted: 10 },
      reason: 'Supply roughly keeps up with demand already.',
    },
    {
      id: 'm-fleece',
      name: 'Men’s fleece pullover',
      category: 'knitwear',
      sizes: 'L',
      art: 'sweater',
      color: '#2F5D50',
      price: 60,
      sellThrough: 0.72,
      propensity: 1.0,
      buyers: 9100,
      listedNow: 8,
      medianDaysToSale: 4.3,
      comparableSold: 36,
      sellingDaysRemaining: 50,
      demand: { now: 150, growth: 1.2, outlook: 'hold' },
      supply: { start: 5, now: 4 },
      intake: { submitted: 40, accepted: 27 },
      reason: 'Plenty of owners, but at $60 a trade-in barely covers its credit and handling.',
    },
    {
      id: 'm-softshell',
      name: 'Men’s softshell jacket',
      category: 'outerwear',
      sizes: 'L',
      art: 'shell',
      color: '#4A4A42',
      price: 85,
      sellThrough: 0.66,
      propensity: 0.8,
      buyers: 5200,
      listedNow: 12,
      medianDaysToSale: 6.2,
      comparableSold: 20,
      sellingDaysRemaining: 60,
      demand: { now: 88, growth: 0.95, outlook: 'fall' },
      supply: { start: 4, now: 4 },
      intake: { submitted: 20, accepted: 13 },
      reason: 'Demand is flat and 12 are already listed. A test in October lost money.',
    },
    {
      id: 'w-trail-runner',
      name: 'Women’s trail running shoe',
      category: 'footwear',
      sizes: '8',
      art: 'shoe',
      color: '#6B7F3A',
      price: 60,
      sellThrough: 0.65,
      propensity: 1,
      buyers: 7300,
      listedNow: 14,
      medianDaysToSale: 6.8,
      comparableSold: 25,
      sellingDaysRemaining: 60,
      demand: { now: 72, growth: 0.85, outlook: 'fall' },
      supply: { start: 5, now: 5 },
      intake: { submitted: 26, accepted: 15 },
      reason: 'Current supply already covers most demand. A campaign would likely lose money.',
    },
    {
      id: 'kids-snow-bib',
      name: 'Kids’ snow bib',
      category: 'kids',
      sizes: '4T, 5T',
      art: 'bib',
      color: '#2F6B8F',
      price: 55,
      sellThrough: 0.8,
      propensity: 1.1,
      buyers: 4900,
      listedNow: 2,
      medianDaysToSale: 4,
      comparableSold: 21,
      sellingDaysRemaining: 18,
      demand: { now: 166, growth: 4, outlook: 'fall' },
      supply: { start: 3, now: 1 },
      intake: { submitted: 18, accepted: 12 },
      reason: 'Demand is spiking, but the season ends before most trade-ins could be listed.',
    },
    {
      id: 'm-trail-runner',
      name: 'Men’s trail running shoe',
      category: 'footwear',
      sizes: '11',
      art: 'shoe',
      color: '#3A5A7A',
      price: 60,
      sellThrough: 0.6,
      propensity: 0.9,
      buyers: 6600,
      listedNow: 16,
      medianDaysToSale: 7.4,
      comparableSold: 22,
      sellingDaysRemaining: 60,
      demand: { now: 61, growth: 0.9, outlook: 'fall' },
      supply: { start: 5, now: 5 },
      intake: { submitted: 24, accepted: 14 },
      reason: '16 already listed and demand is falling. No campaign needed.',
    },
    {
      id: 'kids-rain-shell',
      name: 'Kids’ rain shell',
      category: 'kids',
      sizes: '8',
      art: 'shell',
      color: '#C99A1C',
      price: 40,
      sellThrough: 0.7,
      propensity: 0.9,
      buyers: 3900,
      listedNow: 6,
      medianDaysToSale: 5.5,
      comparableSold: 17,
      sellingDaysRemaining: 90,
      demand: { now: 52, growth: 1.0, outlook: 'hold' },
      supply: { start: 3, now: 3 },
      intake: { submitted: 15, accepted: 10 },
      reason: 'At $40 resale, credit and handling cost more than a sale brings in.',
    },
    {
      id: 'kids-fleece',
      name: 'Kids’ fleece jacket',
      category: 'kids',
      sizes: '10',
      art: 'sweater',
      color: '#8E5BA8',
      price: 35,
      sellThrough: 0.7,
      propensity: 1.0,
      buyers: 4500,
      listedNow: 9,
      medianDaysToSale: 5.0,
      comparableSold: 20,
      sellingDaysRemaining: 60,
      demand: { now: 61, growth: 1.1, outlook: 'hold' },
      supply: { start: 4, now: 3 },
      intake: { submitted: 19, accepted: 13 },
      reason: 'Low price and enough supply. Not worth a bonus.',
    },
  ] as Item[],

  demand: {
    source: 'Storefront events',
    snapshotAgeMinutes: 20,
    /** Assumption: share of unmatched sessions that would have bought, from comparable in-stock sizes. */
    sessionToSaleRate: 0.08,
  },

  season: { claimDays: 7, shippingIntakeDays: 10, intakeWindowDays: 90 },

  audience: {
    source: 'Alder Ridge customer records (aggregate counts only)',
    snapshotAgeMinutes: 60,
    consentVerified: true,
    /** Exclusions, as shares of past buyers. */
    exclusions: [
      { label: 'Returned the item', share: 0.06 },
      { label: 'No marketing permission', share: 0.07 },
      { label: 'Contacted in the last 14 days', share: 0.028 },
    ],
    /** Share of eligible owners held out at random, once, before anyone is contacted. */
    holdoutShare: 0.2,
  },

  offers: [
    { id: 'b5', bonus: 5, acceptRate: 0.0105, sellFactor: 1, observed: { clickRate: 0.048, sellFactor: 1 } },
    { id: 'b10', bonus: 10, acceptRate: 90 / 6736, sellFactor: 1, observed: { clickRate: 0.061, sellFactor: 1.0156 } },
    { id: 'b20', bonus: 20, acceptRate: 0.019, sellFactor: 0.975, observed: { clickRate: 0.074, sellFactor: 0.9625 } },
  ] as Offer[],

  channels: [
    { id: 'email', label: 'Email', detail: 'From Alder Ridge’s existing customer email.', effect: 1, fixedCost: 0, perOwnerCost: 0.015 },
    { id: 'ads', label: 'Targeted ads', detail: 'Social ads shown to the same owners, through your ad account.', effect: 0.3, fixedCost: 300, perOwnerCost: 0.05 },
    { id: 'mail', label: 'Postcard', detail: 'A printed postcard mailed to each owner.', effect: 0.85, fixedCost: 150, perOwnerCost: 0.85 },
  ] as Channel[],

  /** Overlap between channels: each extra channel adds this share of its own effect. */
  channelOverlap: 0.4,

  economics: {
    /** Standard trade-in credit, as a share of the resale price. */
    standardCreditShare: 0.25,
    archiveFeeRate: 0.1,
    handlingPerAccepted: 15,
    carryingPerUnsold: 5,
    /**
     * Without a campaign: the share of each item’s projected ordinary new supply that comes from its
     * eligible past buyers (the rest is from other sellers). The holdout and the no-campaign forecast
     * use this, so they can never exceed the supply projection in the investigation.
     */
    pastBuyerShareOfNewSupply: 0.6,
    /** Days from launch to measurement. */
    measureDays: 45,
    /** Without a campaign, sold share relative to the campaign’s sell-through. */
    baselineSellRatio: 0.9375,
    /** If the trade-in path runs past the season, only this share of normal sell-through holds. */
    offSeasonSellFactor: 0.4,
    /** Stress case: sell-through falls to this share of plan. */
    downsideSellFactor: 55 / 72,
    /** Limit on sign-ups as a multiple of forecast accepted items. */
    signupLimitFactor: 1.22,
    /** Share of sign-ups that ship an item that passes inspection. */
    signupToAccepted: 0.923,
    claimWindowDays: 7,
  },

  email: {
    link: 'alder-ridge.example/trade-in',
    previewAddress: 'you@alderridge.example',
  },

  /** Simulation of what happens after launch (synthetic). */
  simulation: {
    delivered: 0.985,
    openRate: 0.44,
    unsubscribeRate: 0.0021,
    realizedVsForecast: 96 / 90,
    day5: { signupsShare: 0.62, shippedShare: 0.38, acceptedShare: 0.12 },
    reminderLift: 0.1,
    lateCohortFactor: 0.95,
    projectionBand: 0.12,
    /** Holdout outcomes follow the no-campaign baseline; this share of them had arrived by day 5. */
    holdoutDay5Share: 0.12,
    medianDaysClaimToListing: 9,
    managerMinutes: 25,
    manualBaselineMinutes: 600,
  },

  /** Earlier weekly runs, for the history view. Authored, not simulated. */
  pastRuns: [
    {
      week: 'Dec 7',
      focus: 'Fleece and knitwear',
      items: 6,
      offer: '$10 bonus by email',
      status: 'running',
      day: 7,
      contacted: 4200,
      accepted: 23,
      projected: [41, 50],
      note: 'Ahead of forecast. You approved up to 8,400 owners.',
      action: { label: 'Expand to 4,200 more owners', done: 'Expansion scheduled. Simulated.' },
    },
    {
      week: 'Nov 30',
      focus: 'Insulated outerwear',
      items: 9,
      offer: '$10 vs. $20 bonus by email',
      status: 'running',
      day: 14,
      contacted: 9600,
      accepted: 71,
      projected: [88, 104],
      note: 'Sign-ups have closed. Items are arriving for inspection.',
      action: { label: 'Remind owners who signed up but haven’t shipped', done: 'Reminder scheduled. Simulated.' },
    },
    {
      week: 'Nov 23',
      focus: 'Hiking boots',
      items: 5,
      offer: 'None',
      status: 'skipped',
      note: 'Not launched. The recommendation expired after a week.',
    },
    {
      week: 'Nov 16',
      focus: 'Rain shells and boots',
      items: 7,
      offer: '$10 bonus by email',
      status: 'running',
      day: 28,
      contacted: 7100,
      accepted: 64,
      projected: [70, 78],
      note: 'Results are due Dec 31.',
    },
    {
      week: 'Oct 26',
      focus: 'Kids’ snowwear',
      items: 4,
      offer: '$5 vs. $10 bonus by email',
      status: 'measured',
      contacted: 6800,
      accepted: 58,
      net: 2140,
      note: 'Paid for itself. The $10 bonus did better.',
      action: { label: 'Use $10 as the default for kids’ items', done: 'Default updated. Simulated.' },
    },
    {
      week: 'Oct 19',
      focus: 'Softshells',
      items: 3,
      offer: '$10 bonus by email and ads',
      status: 'measured',
      contacted: 5300,
      accepted: 19,
      net: -380,
      note: 'Didn’t pay. The agent now holds softshells below the cut line until demand recovers.',
    },
  ] as PastRun[],
};

export type Fixture = typeof FIXTURE;

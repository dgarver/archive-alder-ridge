/**
 * The single typed fixture for the demo. Everything here is SYNTHETIC and illustrative.
 * Brands are fictional. No number here represents Archive performance.
 */

export type ItemArt = 'puffer' | 'shell' | 'sweater' | 'bib' | 'shoe';
export type Confidence = 'High' | 'Medium' | 'Low';

/** A row on the opportunities dashboard. */
export interface Opportunity {
  id: string;
  brand: string;
  item: string;
  sizes: string;
  art: ItemArt;
  color: string;
  unmatchedSessions: number;
  sessionsChangePct: number;
  weeklySessions: number[]; // last 8 weeks, oldest first
  availableNow: number;
  eligibleOwners: number;
  estCost: number;
  estBenefit: number;
  confidence: Confidence;
  confidenceReason: string;
  /** Only the featured opportunity has a full walkthrough in this demo. */
  walkthrough: boolean;
}

export type OfferId = 'b5' | 'b10' | 'b20';
export type ChannelId = 'email' | 'ads' | 'mail';

export interface Offer {
  id: OfferId;
  bonus: number;
  /** Assumed accepted jackets per contacted owner, by email alone. */
  acceptRate: number;
  /** Assumed share of accepted jackets that sell, net of returns, in the window. */
  sellThrough: number;
  /** Simulated outcomes used for the day-5 snapshot and day-45 results. */
  observed: { clickRate: number; sellThrough: number };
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

export const FIXTURE = {
  agent: {
    itemsReviewed: 214,
    brandsReviewed: 9,
    reviewedAt: 'Today, 7:40 a.m.',
  },

  opportunities: [
    {
      id: 'alder-insulated',
      brand: 'Alder Ridge',
      item: 'Women’s insulated jacket',
      sizes: 'M, L',
      art: 'puffer',
      color: '#B4501E',
      unmatchedSessions: 1240,
      sessionsChangePct: 37,
      weeklySessions: [205, 214, 236, 251, 296, 305, 316, 323],
      availableNow: 4,
      eligibleOwners: 8420,
      estCost: 0, // computed from the plan model in calc.ts
      estBenefit: 0, // computed from the plan model in calc.ts
      confidence: 'High',
      confidenceReason: 'Demand is rising, new supply is nearly zero and comparable jackets sell in about 3 days.',
      walkthrough: true,
    },
    {
      id: 'kestrel-shell',
      brand: 'Kestrel Outfitters',
      item: 'Men’s rain shell',
      sizes: 'L, XL',
      art: 'shell',
      color: '#3F5E6E',
      unmatchedSessions: 860,
      sessionsChangePct: 12,
      weeklySessions: [188, 192, 199, 201, 205, 210, 214, 231],
      availableNow: 9,
      eligibleOwners: 5140,
      estCost: 650,
      estBenefit: 910,
      confidence: 'High',
      confidenceReason: 'Steady demand and a large owner base. Supply is thin but not zero.',
      walkthrough: false,
    },
    {
      id: 'marlow-sweater',
      brand: 'Marlow & Pine',
      item: 'Fisherman wool sweater',
      sizes: 'S',
      art: 'sweater',
      color: '#C9B48A',
      unmatchedSessions: 410,
      sessionsChangePct: 5,
      weeklySessions: [96, 99, 101, 98, 100, 103, 104, 103],
      availableNow: 6,
      eligibleOwners: 2310,
      estCost: 320,
      estBenefit: 380,
      confidence: 'Medium',
      confidenceReason: 'Real demand, but a small owner base limits how much supply a campaign could unlock.',
      walkthrough: false,
    },
    {
      id: 'tidewater-bib',
      brand: 'Tidewater Kids',
      item: 'Snow bib',
      sizes: '4T, 5T',
      art: 'bib',
      color: '#2F6B8F',
      unmatchedSessions: 520,
      sessionsChangePct: 64,
      weeklySessions: [41, 52, 66, 80, 98, 115, 141, 166],
      availableNow: 2,
      eligibleOwners: 3900,
      estCost: 540,
      estBenefit: 260,
      confidence: 'Low',
      confidenceReason: 'Demand is spiking, but the season ends before most trade-ins could be listed.',
      walkthrough: false,
    },
    {
      id: 'alder-runner',
      brand: 'Alder Ridge',
      item: 'Women’s trail running shoe',
      sizes: '8',
      art: 'shoe',
      color: '#6B7F3A',
      unmatchedSessions: 300,
      sessionsChangePct: -8,
      weeklySessions: [84, 82, 80, 79, 78, 76, 74, 72],
      availableNow: 14,
      eligibleOwners: 6200,
      estCost: 600,
      estBenefit: -120,
      confidence: 'Low',
      confidenceReason: 'Current supply already covers most demand. A campaign would likely lose money.',
      walkthrough: false,
    },
  ] as Opportunity[],

  /** The featured case: Alder Ridge women’s insulated jacket, sizes M and L. */
  case: {
    brand: 'Alder Ridge',
    item: 'Women’s insulated jacket',
    sizes: ['M', 'L'],
    opening: {
      unmatchedSessions: 1240,
      sessionsBySize: { M: 720, L: 520 },
      windowDays: 30,
      availableUnits: 4,
      medianDaysToSale: 3.2,
      comparableSold: 50,
    },
    demand: {
      source: 'Storefront events',
      snapshotAgeMinutes: 20,
      /** Weeks ending on these dates (Sundays). */
      weeks: ['Sep 27', 'Oct 4', 'Oct 11', 'Oct 18', 'Oct 25', 'Nov 1', 'Nov 8', 'Nov 15', 'Nov 22', 'Nov 29', 'Dec 6', 'Dec 13'],
      unmatchedSessions: [150, 162, 171, 188, 205, 214, 236, 251, 296, 305, 316, 323],
      projectionWeeks: ['Dec 20', 'Dec 27', 'Jan 3', 'Jan 10', 'Jan 17', 'Jan 24'],
      projectedSessions: [328, 334, 330, 322, 318, 310],
      /** Assumption: share of unmatched sessions that would have bought, from comparable in-stock sizes. */
      sessionToSaleRate: 0.08,
    },
    supply: {
      source: 'Listings and intake manifest',
      newListings: [7, 6, 6, 5, 4, 4, 3, 3, 2, 1, 1, 0],
      projectedNewListings: [1, 1, 1, 0, 1, 0],
    },
    season: {
      sellingDaysRemaining: 45,
      claimDays: 7,
      shippingIntakeDays: 10,
      note: 'Last winter, demand for insulated jackets stayed within 10% of its December level until mid-February.',
    },
    qualification: {
      windowDays: 90,
      submitted: 61,
      accepted: 38,
      reasons: [
        { label: 'Stains or tears', count: 11, cosmetic: false },
        { label: 'Clumped insulation', count: 6, cosmetic: false },
        { label: 'Missing care label', count: 4, cosmetic: true },
        { label: 'Light pilling', count: 2, cosmetic: true },
      ],
    },
    audience: {
      source: 'Alder Ridge customer records (aggregate counts only)',
      snapshotAgeMinutes: 60,
      consentVerified: true,
      matchingPastBuyers: 10000,
      exclusions: [
        { label: 'Returned the jacket', count: 600 },
        { label: 'No marketing permission', count: 700 },
        { label: 'Contacted in the last 14 days', count: 280 },
      ],
      holdout: 1684,
      seed: 20261214,
    },
  },

  offers: [
    { id: 'b5', bonus: 5, acceptRate: 0.0105, sellThrough: 0.8, observed: { clickRate: 0.048, sellThrough: 0.8 } },
    { id: 'b10', bonus: 10, acceptRate: 90 / 6736, sellThrough: 0.8, observed: { clickRate: 0.061, sellThrough: 0.8125 } },
    { id: 'b20', bonus: 20, acceptRate: 0.019, sellThrough: 0.78, observed: { clickRate: 0.074, sellThrough: 0.77 } },
  ] as Offer[],

  channels: [
    { id: 'email', label: 'Email', detail: 'From Alder Ridge’s existing customer email.', effect: 1, fixedCost: 100, perOwnerCost: 0 },
    { id: 'ads', label: 'Targeted ads', detail: 'Social ads shown to the same owners, through the brand’s ad account.', effect: 0.3, fixedCost: 300, perOwnerCost: 0.05 },
    { id: 'mail', label: 'Postcard', detail: 'A printed postcard mailed to each owner.', effect: 0.85, fixedCost: 150, perOwnerCost: 0.85 },
  ] as Channel[],

  /** Overlap between channels: each extra channel adds this share of its own effect. */
  channelOverlap: 0.4,

  economics: {
    standardCredit: 30,
    pricePerSale: 120,
    archiveFeeRate: 0.1,
    handlingPerAccepted: 15,
    carryingPerUnsold: 5,
    /** Without a campaign, per owner, from history. */
    baseline: { acceptedPerOwner: 32 / 6736, soldPerOwner: 24 / 6736 },
    /** Stress case: share of accepted jackets that sell. */
    downsideSellThrough: 55 / 90,
    /** Limit on sign-ups as a multiple of forecast accepted jackets. */
    signupLimitFactor: 1.22,
    /** Share of sign-ups that ship a jacket that passes inspection. */
    signupToAccepted: 0.923,
    claimWindowDays: 7,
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
    holdout: { accepted: 8, sold: 6, day5Accepted: 1 },
    medianDaysClaimToListing: 9,
    managerMinutes: 18,
    manualBaselineMinutes: 90,
  },
};

export type Fixture = typeof FIXTURE;

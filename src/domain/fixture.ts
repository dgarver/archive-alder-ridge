/**
 * The single typed fixture for the demo. Everything here is SYNTHETIC.
 *
 * The three opening metrics (1,240 sessions, 4 units, 3.2 days) anchor the demo to the
 * case deck. Every other rate, count, financial term and outcome is illustrative and must
 * not be represented as Archive performance.
 */

export type Size = 'M' | 'L';

export interface CatalogListing {
  id: string;
  rawSizeLabel: string;
  indexed: boolean;
  visible: boolean;
}

export interface IntakeScenario {
  totalMatching: number;
  bySize: Record<Size, number>;
  note: string;
}

export interface ForecastScenario {
  accepted: number;
  sold: number;
}

export interface Fixture {
  brand: string;
  category: string;
  sizes: Size[];
  opening: {
    unmatchedSessions: number;
    sessionsBySize: Record<Size, number>;
    windowDays: number;
    availableUnits: number;
    availableBySize: Record<Size, number>;
    medianDaysToSale: number;
    comparableSold: number;
  };
  catalog: {
    source: string;
    sizeMap: Record<string, Size>;
    listings: CatalogListing[];
  };
  intake: {
    source: string;
    snapshotAgeMinutes: number | null;
    scenarios: Record<IntakeChoice, IntakeScenario>;
  };
  season: {
    sellingDaysRemaining: number;
    claimDays: number;
    shippingIntakeDays: number;
  };
  audience: {
    source: string;
    matchingPastBuyers: number;
    exclusions: { key: string; label: string; count: number }[];
    consentVerified: boolean;
    snapshotAgeMinutes: number | null;
    assignment: { seed: number; outreach: number; holdout: number };
  };
  offer: {
    standardCredit: number;
    bonus: number;
    reservationCap: number;
    claimWindowDays: number;
    acceptanceRateLow: number;
    acceptanceRateHigh: number;
  };
  economics: {
    pricePerSale: number;
    archiveFeeRate: number;
    handlingPerAccepted: number;
    carryingPerUnsold: number;
    campaignFixedCost: number;
  };
  forecast: {
    noAction: ForecastScenario;
    outreach: ForecastScenario;
    downside: ForecastScenario;
  };
  dayOne: {
    reservations: number;
    duplicateContacts: number;
    ineligibleSends: number;
    optOuts: number;
    contactsAfterOptOut: number;
  };
  results: {
    reservations: number;
    outreach: ForecastScenario;
    holdout: ForecastScenario;
    medianDaysClaimToListing: number;
    managerMinutes: number;
    manualBaselineMinutes: number;
  };
}

export type IntakeChoice = 0 | 72;
export const INTAKE_CHOICES: IntakeChoice[] = [0, 72];

export const FIXTURE: Fixture = {
  brand: 'Alder Ridge',
  category: 'Women’s insulated jackets',
  sizes: ['M', 'L'],
  opening: {
    unmatchedSessions: 1240,
    sessionsBySize: { M: 720, L: 520 },
    windowDays: 30,
    availableUnits: 4,
    availableBySize: { M: 2, L: 2 },
    medianDaysToSale: 3.2,
    comparableSold: 50,
  },
  catalog: {
    source: 'Current catalog export',
    sizeMap: { M: 'M', Medium: 'M', L: 'L', Large: 'L' },
    listings: [
      { id: 'AR-INS-2041', rawSizeLabel: 'Medium', indexed: true, visible: true },
      { id: 'AR-INS-2077', rawSizeLabel: 'M', indexed: true, visible: true },
      { id: 'AR-INS-2112', rawSizeLabel: 'Large', indexed: true, visible: true },
      { id: 'AR-INS-2139', rawSizeLabel: 'L', indexed: true, visible: true },
    ],
  },
  intake: {
    source: 'Intake manifest',
    snapshotAgeMinutes: 15,
    scenarios: {
      0: { totalMatching: 0, bySize: { M: 0, L: 0 }, note: 'No matching jackets are pending intake.' },
      72: {
        totalMatching: 72,
        bySize: { M: 40, L: 32 },
        note: 'Due for inspection tomorrow. No confirmed listing date.',
      },
    },
  },
  season: { sellingDaysRemaining: 45, claimDays: 7, shippingIntakeDays: 10 },
  audience: {
    source: 'Brand audience snapshot (aggregate counts only)',
    matchingPastBuyers: 10000,
    exclusions: [
      { key: 'returns', label: 'Returned the jacket', count: 600 },
      { key: 'permission', label: 'No marketing permission', count: 700 },
      { key: 'recent', label: 'Contacted in the last 14 days', count: 280 },
    ],
    consentVerified: true,
    snapshotAgeMinutes: 60,
    assignment: { seed: 20261214, outreach: 6736, holdout: 1684 },
  },
  offer: {
    standardCredit: 30,
    bonus: 10,
    reservationCap: 110,
    claimWindowDays: 7,
    acceptanceRateLow: 0.0097,
    acceptanceRateHigh: 0.0165,
  },
  economics: {
    pricePerSale: 120,
    archiveFeeRate: 0.1,
    handlingPerAccepted: 15,
    carryingPerUnsold: 5,
    campaignFixedCost: 100,
  },
  forecast: {
    noAction: { accepted: 32, sold: 24 },
    outreach: { accepted: 90, sold: 72 },
    downside: { accepted: 90, sold: 55 },
  },
  dayOne: { reservations: 24, duplicateContacts: 0, ineligibleSends: 0, optOuts: 0, contactsAfterOptOut: 0 },
  results: {
    reservations: 104,
    outreach: { accepted: 96, sold: 78 },
    holdout: { accepted: 8, sold: 6 },
    medianDaysClaimToListing: 9,
    managerMinutes: 18,
    manualBaselineMinutes: 90,
  },
};

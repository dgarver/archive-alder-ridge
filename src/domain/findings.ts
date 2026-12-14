import { audienceWaterfall, num, normalizeCatalog, timeline } from './calc';
import type { Fixture, IntakeChoice } from './fixture';

/**
 * Authored findings for the simulated agent. Values are computed from the fixture;
 * the wording is authored. These are completed checks, not a model's monologue.
 */
export interface Finding {
  id: 'demand' | 'hidden' | 'intake' | 'time' | 'owners';
  question: string;
  source: string;
  window: string;
  observed: string;
  implication: string;
  observations: string[];
  assumptions: string[];
  status: 'clear' | 'attention';
}

function ageLabel(minutes: number | null) {
  if (minutes === null) return 'Missing';
  if (minutes < 60) return `Updated ${minutes} minutes ago`;
  const h = Math.round(minutes / 60);
  return `Updated ${h} hour${h === 1 ? '' : 's'} ago`;
}

export function buildFindings(f: Fixture, intake: IntakeChoice): Finding[] {
  const o = f.opening;
  const catalog = normalizeCatalog(f);
  const t = timeline(f);
  const aud = audienceWaterfall(f);
  const scenario = f.intake.scenarios[intake];
  const labels = Object.entries(f.catalog.sizeMap)
    .filter(([raw, size]) => raw !== size)
    .map(([raw, size]) => `${raw}/${size}`)
    .join(' and ');

  return [
    {
      id: 'demand',
      question: 'Is demand credible?',
      source: 'Storefront events',
      window: `Last ${o.windowDays} days`,
      observed: `M accounts for ${num(o.sessionsBySize.M)} unmatched sessions and L for ${num(o.sessionsBySize.L)}. ${o.comparableSold} comparable jackets sold in a median ${o.medianDaysToSale} days.`,
      implication: 'Enough evidence to investigate. Do not convert sessions directly into revenue.',
      observations: [
        `${num(o.unmatchedSessions)} sessions repeated a size-specific search or requested a restock and found no match.`,
        `${o.comparableSold} comparable listings sold quickly in the same window.`,
      ],
      assumptions: ['Sessions are neither unique people nor guaranteed sales.', 'Time to sale excludes unsold stock.'],
      status: 'clear',
    },
    {
      id: 'hidden',
      question: 'Could stock be hidden?',
      source: f.catalog.source,
      window: 'Today',
      observed: `Normalized ${labels}. ${catalog.eligible} eligible listings, ${
        catalog.visible === catalog.eligible ? `all ${catalog.visible}` : `only ${catalog.visible}`
      } indexed and visible.`,
      implication: `A size-label correction would expose ${catalog.hidden === 0 ? 'zero' : catalog.hidden} additional units.`,
      observations: [`${catalog.bySize.M} M and ${catalog.bySize.L} L listings are live.`, `${catalog.unresolved.length} size labels are unresolved.`],
      assumptions: [],
      status: 'clear',
    },
    {
      id: 'intake',
      question: 'Is stock already coming?',
      source: f.intake.source,
      window: ageLabel(f.intake.snapshotAgeMinutes),
      observed:
        scenario.totalMatching === 0
          ? '0 matching units pending intake.'
          : `${scenario.totalMatching} matching units pending: ${scenario.bySize.M} M and ${scenario.bySize.L} L. ${scenario.note}`,
      implication:
        scenario.totalMatching === 0
          ? 'Check this before spending money. Nothing matching is on its way.'
          : 'These could cover the low end of the projected campaign yield. Confirm the listing date before spending money.',
      observations: [scenario.note],
      assumptions: scenario.totalMatching === 0 ? [] : ['Not every unit will pass inspection. Sellable counts are unconfirmed.'],
      status: scenario.totalMatching === 0 ? 'clear' : 'attention',
    },
    {
      id: 'time',
      question: 'Is there time?',
      source: 'Season calendar and comparable sales',
      window: `${t.sellingDaysRemaining} selling days remain`,
      observed: `${f.season.claimDays} days to claim + ${f.season.shippingIntakeDays} for shipping and intake + ${f.opening.medianDaysToSale} typical days to sell = ${t.typicalDays} days.`,
      implication: `The typical path takes ${t.typicalDays} days. Late or unsold items remain a risk.`,
      observations: [`${t.sellingDaysRemaining} selling days remain in the season.`],
      assumptions: ['Claim, shipping and intake durations are planning allowances.', `${f.opening.medianDaysToSale} days is a median of sold jackets only.`],
      status: t.fits ? 'clear' : 'attention',
    },
    {
      id: 'owners',
      question: 'Can the brand reach owners?',
      source: f.audience.source,
      window: ageLabel(f.audience.snapshotAgeMinutes),
      observed: `${num(aud.start)} distinct matching past buyers, less ${aud.steps.map((s) => `${num(s.removed)} ${s.label.toLowerCase()}`).join(', ')}, applied in order.`,
      implication: `${num(aud.eligible)} eligible owners. Purchase history is a proxy for ownership. Only aggregate counts reach Archive.`,
      observations: [`Marketing permission is ${f.audience.consentVerified ? 'verified' : 'unverified'} in the snapshot.`],
      assumptions: ['A past buyer still owns the jacket and could trade it in.'],
      status: 'clear',
    },
  ];
}

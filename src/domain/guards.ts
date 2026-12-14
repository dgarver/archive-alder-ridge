import { claimReservations, creditExposure, forecast, normalizeCatalog, timeline } from './calc';
import type { Fixture, IntakeChoice } from './fixture';

/** Snapshots older than this are stale for the purposes of this demo. */
export const STALE_AFTER_MINUTES = 24 * 60;

export interface Blocker {
  code: 'inventory_snapshot' | 'size_mapping' | 'consent' | 'audience_snapshot' | 'assignment';
  missing: string;
  team: string;
}

export type Readiness =
  | { kind: 'blocked'; blockers: Blocker[] }
  | { kind: 'held'; units: number; bySize: { M: number; L: number }; task: string }
  | { kind: 'no_campaign'; failing: string[] }
  | { kind: 'ready'; summary: string };

export const OPS_TASK =
  'Resale Ops — confirm sellable counts by size and expected listing date tomorrow. Recheck demand when inventory posts.';

export const READY_SUMMARY =
  'The jackets are visible, they sell quickly, and no matching stock is scheduled. Test a $10 trade-in bonus with eligible past buyers.';

export function isStale(ageMinutes: number | null): boolean {
  return ageMinutes === null || ageMinutes > STALE_AFTER_MINUTES;
}

/** Guard 1: block outreach if evidence is missing, stale, unmapped or consent is uncertain. */
export function evidenceBlockers(f: Fixture): Blocker[] {
  const blockers: Blocker[] = [];
  if (isStale(f.intake.snapshotAgeMinutes)) {
    blockers.push({
      code: 'inventory_snapshot',
      missing: f.intake.snapshotAgeMinutes === null ? 'Intake manifest is missing.' : 'Intake manifest is older than 24 hours.',
      team: 'Resale Ops',
    });
  }
  const catalog = normalizeCatalog(f);
  if (catalog.unresolved.length > 0) {
    blockers.push({
      code: 'size_mapping',
      missing: `Unresolved size labels: ${catalog.unresolved.join(', ')}.`,
      team: 'Catalog team',
    });
  }
  if (!f.audience.consentVerified) {
    blockers.push({ code: 'consent', missing: 'Marketing consent is unverified for the audience.', team: 'Alder Ridge CRM' });
  }
  if (isStale(f.audience.snapshotAgeMinutes)) {
    blockers.push({ code: 'audience_snapshot', missing: 'Brand audience snapshot is missing or stale.', team: 'Alder Ridge CRM' });
  }
  return blockers;
}

/** Guard 2: recommend no campaign if the season is too short or the lift is not positive. */
export function campaignViabilityFailures(f: Fixture): string[] {
  const failing: string[] = [];
  const t = timeline(f);
  if (!t.fits) {
    failing.push(
      `Claim, processing and typical sale take ${t.typicalDays} days, but only ${t.sellingDaysRemaining} selling days remain.`,
    );
  }
  const fc = forecast(f);
  if (fc.lift <= 0) {
    failing.push(`Forecast lift over doing nothing is ${fc.lift < 0 ? '−' : ''}$${Math.abs(Math.round(fc.lift))}, which is not positive.`);
  }
  return failing;
}

/** Order matters: missing evidence, then supply already on its way, then economics. */
export function evaluateReadiness(f: Fixture, intake: IntakeChoice): Readiness {
  const blockers = evidenceBlockers(f);
  if (blockers.length) return { kind: 'blocked', blockers };
  const scenario = f.intake.scenarios[intake];
  if (scenario.totalMatching > 0) {
    return { kind: 'held', units: scenario.totalMatching, bySize: scenario.bySize, task: OPS_TASK };
  }
  const failing = campaignViabilityFailures(f);
  if (failing.length) return { kind: 'no_campaign', failing };
  return { kind: 'ready', summary: READY_SUMMARY };
}

export interface LaunchContext {
  approvedVersion: number | null;
  proposalVersion: number;
  sendCount: number;
  reservations: number;
}

export type LaunchCheck = { ok: true } | { ok: false; reason: string };

/** Guard 3: launch only an approved, unchanged proposal that has never been sent. */
export function checkLaunch(f: Fixture, intake: IntakeChoice, ctx: LaunchContext): LaunchCheck {
  if (ctx.sendCount > 0) return { ok: false, reason: 'A send is already recorded for this proposal.' };
  if (ctx.approvedVersion === null) return { ok: false, reason: 'Brand approval is missing.' };
  if (ctx.approvedVersion !== ctx.proposalVersion) {
    return { ok: false, reason: `Approval covers v${ctx.approvedVersion}, but the proposal is now v${ctx.proposalVersion}.` };
  }
  const readiness = evaluateReadiness(f, intake);
  if (readiness.kind !== 'ready') return { ok: false, reason: `Pre-launch recheck failed (${readiness.kind}).` };
  if (ctx.reservations >= f.offer.reservationCap) return { ok: false, reason: 'Reservation cap already reached.' };
  return { ok: true };
}

export interface ActivitySnapshot {
  reservations: number;
  bonusReserved: number;
  duplicateContacts: number;
  ineligibleSends: number;
  optOuts: number;
  contactsAfterOptOut: number;
}

export interface Safeguard {
  label: string;
  ok: boolean;
  detail: string;
}

/** Guards 4 and 5: cap handling and pause conditions, evaluated on each daily snapshot. */
export function monitorActivity(f: Fixture, s: ActivitySnapshot) {
  const exposure = creditExposure(f);
  const cap = claimReservations(s.reservations, 0, f.offer.reservationCap);
  const safeguards: Safeguard[] = [
    {
      label: 'Reservation cap',
      ok: true,
      detail: cap.closed
        ? `Cap of ${f.offer.reservationCap} reached. New claims closed; confirmed reservations honored.`
        : `${s.reservations} of ${f.offer.reservationCap} reserved. Claims open.`,
    },
    {
      label: 'Bonus spend',
      ok: s.bonusReserved <= exposure.maxExtraCredit,
      detail: `$${s.bonusReserved} reserved of $${exposure.maxExtraCredit} maximum.`,
    },
    { label: 'Duplicate contacts', ok: s.duplicateContacts === 0, detail: `${s.duplicateContacts} found.` },
    { label: 'Ineligible sends', ok: s.ineligibleSends === 0, detail: `${s.ineligibleSends} found.` },
    {
      label: 'Contact after opt-out',
      ok: s.contactsAfterOptOut === 0,
      detail: `${s.optOuts} opt-outs, suppressed immediately. ${s.contactsAfterOptOut} contacted after opting out.`,
    },
  ];
  const paused = safeguards.some((g) => !g.ok);
  return { safeguards, paused, claimsClosed: cap.closed, suppressOptOuts: s.optOuts };
}

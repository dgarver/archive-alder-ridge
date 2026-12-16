import { type Plan, audienceWaterfall, claimSignups, forecastPlan, includedOffers, recommendedOffer, defaultPlan, timeline } from './calc';
import type { Fixture } from './fixture';

/** Snapshots older than this are stale for the purposes of this demo. */
export const STALE_AFTER_MINUTES = 24 * 60;

export const RECOMMENDATION = 'Test trade-in bonuses with eligible past buyers.';

export interface Blocker {
  code: 'demand_snapshot' | 'consent' | 'audience_snapshot';
  missing: string;
  team: string;
}

export type Readiness =
  | { kind: 'blocked'; blockers: Blocker[] }
  | { kind: 'no_campaign'; failing: string[] }
  | { kind: 'ready'; summary: string };

export function isStale(ageMinutes: number | null): boolean {
  return ageMinutes === null || ageMinutes > STALE_AFTER_MINUTES;
}

/** Block outreach if evidence is missing or stale, or consent is uncertain. */
export function evidenceBlockers(f: Fixture): Blocker[] {
  const blockers: Blocker[] = [];
  if (isStale(f.case.demand.snapshotAgeMinutes)) {
    blockers.push({ code: 'demand_snapshot', missing: 'Storefront demand data is missing or older than 24 hours.', team: 'Data platform' });
  }
  if (!f.case.audience.consentVerified) {
    blockers.push({ code: 'consent', missing: 'Marketing consent is unverified for the audience.', team: 'Alder Ridge CRM' });
  }
  if (isStale(f.case.audience.snapshotAgeMinutes)) {
    blockers.push({ code: 'audience_snapshot', missing: 'Customer records snapshot is missing or stale.', team: 'Alder Ridge CRM' });
  }
  return blockers;
}

/** Recommend no campaign if the season is too short or the best offer does not pay. */
export function campaignViabilityFailures(f: Fixture): string[] {
  const failing: string[] = [];
  const t = timeline(f);
  if (!t.fits) {
    failing.push(`Sign-up, shipping and a typical sale take ${t.typicalDays} days, but only ${t.sellingDaysRemaining} selling days remain.`);
  }
  const best = forecastPlan(f, { ...defaultPlan(f), testSize: audienceWaterfall(f).available, offers: { b5: { included: false, weight: 1 }, b10: { included: false, weight: 1 }, b20: { included: false, weight: 1 }, [recommendedOffer(f)]: { included: true, weight: 1 } } as Plan['offers'] });
  if (best.lift <= 0) failing.push(`The best offer’s forecast benefit over doing nothing is ${best.lift < 0 ? '−' : ''}$${Math.abs(best.lift)}, which is not positive.`);
  return failing;
}

export function evaluateReadiness(f: Fixture): Readiness {
  const blockers = evidenceBlockers(f);
  if (blockers.length) return { kind: 'blocked', blockers };
  const failing = campaignViabilityFailures(f);
  if (failing.length) return { kind: 'no_campaign', failing };
  return { kind: 'ready', summary: RECOMMENDATION };
}

/** A plan the brand can be asked to approve. */
export function planProblems(f: Fixture, plan: Plan): string[] {
  const problems: string[] = [];
  if (!includedOffers(plan).length) problems.push('Choose at least one offer.');
  if (!Object.values(plan.channels).some(Boolean)) problems.push('Choose at least one channel.');
  const available = audienceWaterfall(f).available;
  if (plan.testSize <= 0 || plan.testSize > available) problems.push(`Test size must be between 1 and ${available.toLocaleString('en-US')} owners.`);
  for (const [id, e] of Object.entries(plan.emails)) {
    if (e && (!e.subject.trim() || !e.body.trim())) problems.push(`The $${id.slice(1)} email needs a subject and a message.`);
  }
  return problems;
}

export interface LaunchContext {
  approvedVersion: number | null;
  proposalVersion: number;
  approvedMax: number | null;
  sendCount: number;
}

export type LaunchCheck = { ok: true } | { ok: false; reason: string };

/** Launch only an approved, unchanged proposal that has never been sent, within the approved size. */
export function checkLaunch(f: Fixture, plan: Plan, ctx: LaunchContext): LaunchCheck {
  if (ctx.sendCount > 0) return { ok: false, reason: 'A send is already recorded for this proposal.' };
  if (ctx.approvedVersion === null || ctx.approvedMax === null) return { ok: false, reason: 'Brand approval is missing.' };
  if (ctx.approvedVersion !== ctx.proposalVersion) {
    return { ok: false, reason: `Approval covers v${ctx.approvedVersion}, but the proposal is now v${ctx.proposalVersion}.` };
  }
  if (plan.testSize > ctx.approvedMax) return { ok: false, reason: 'The test is larger than the brand approved.' };
  const problems = planProblems(f, plan);
  if (problems.length) return { ok: false, reason: problems[0] };
  const readiness = evaluateReadiness(f);
  if (readiness.kind !== 'ready') return { ok: false, reason: `Pre-launch recheck failed (${readiness.kind}).` };
  return { ok: true };
}

/** Expanding is allowed only while running and only within the brand’s approved maximum. */
export function checkExpand(contacted: number, approvedMax: number | null, expanded: boolean): LaunchCheck {
  if (approvedMax === null) return { ok: false, reason: 'Brand approval is missing.' };
  if (expanded) return { ok: false, reason: 'The test has already been expanded.' };
  if (contacted >= approvedMax) return { ok: false, reason: 'The test already reaches the approved maximum.' };
  return { ok: true };
}

export interface ActivitySnapshot {
  signups: number;
  signupLimit: number;
  bonusCommitted: number;
  maxBonusSpend: number;
  duplicateContacts: number;
  ineligibleSends: number;
  unsubscribed: number;
  contactsAfterUnsubscribe: number;
}

export interface Safeguard {
  label: string;
  ok: boolean;
  detail: string;
}

/** Pause conditions, evaluated on each daily snapshot. Written in plain language. */
export function monitorActivity(s: ActivitySnapshot) {
  const cap = claimSignups(s.signups, 0, s.signupLimit);
  const safeguards: Safeguard[] = [
    {
      label: 'Spend',
      ok: s.bonusCommitted <= s.maxBonusSpend,
      detail: `$${s.bonusCommitted.toLocaleString('en-US')} of bonus committed so far, within the $${s.maxBonusSpend.toLocaleString('en-US')} limit.`,
    },
    {
      label: 'Sign-up limit',
      ok: true,
      detail: cap.closed
        ? 'The sign-up limit is reached. New sign-ups are closed and existing ones are honored.'
        : `${s.signups.toLocaleString('en-US')} of ${s.signupLimit.toLocaleString('en-US')} sign-up spots used.`,
    },
    {
      label: 'Right people only',
      ok: s.duplicateContacts === 0 && s.ineligibleSends === 0,
      detail: `${s.duplicateContacts} duplicate and ${s.ineligibleSends} ineligible messages.`,
    },
    {
      label: 'Unsubscribes',
      ok: s.contactsAfterUnsubscribe === 0,
      detail: `${s.unsubscribed} people unsubscribed. They won’t be contacted again.`,
    },
  ];
  return { safeguards, paused: safeguards.some((g) => !g.ok), signupsClosed: cap.closed };
}

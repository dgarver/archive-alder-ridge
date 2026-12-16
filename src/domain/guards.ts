import { type Plan, availableFor, claimSignups, forecastPlan, includedOffers, recommendedOffer, testSizeOf } from './calc';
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
  if (isStale(f.demand.snapshotAgeMinutes)) {
    blockers.push({ code: 'demand_snapshot', missing: 'Storefront demand data is missing or older than 24 hours.', team: 'Archive data platform' });
  }
  if (!f.audience.consentVerified) {
    blockers.push({ code: 'consent', missing: 'Marketing consent is unverified for the audience.', team: 'Alder Ridge CRM' });
  }
  if (isStale(f.audience.snapshotAgeMinutes)) {
    blockers.push({ code: 'audience_snapshot', missing: 'Customer records snapshot is missing or stale.', team: 'Alder Ridge CRM' });
  }
  return blockers;
}

/** Recommend no campaign if nothing is selected or the best offer does not pay across the set. */
export function campaignViabilityFailures(f: Fixture, items: string[]): string[] {
  if (!items.length) return ['No items are selected.'];
  const offers: Plan['offers'] = { b5: { included: false, weight: 50 }, b10: { included: false, weight: 50 }, b20: { included: false, weight: 50 } };
  offers[recommendedOffer(f, items)].included = true;
  const best = forecastPlan(f, { items, offers, channels: { email: true, ads: false, mail: false }, testShare: 1, emails: {} });
  if (best.lift <= 0) {
    return [`The best offer’s forecast benefit over doing nothing is ${best.lift < 0 ? '−' : ''}$${Math.abs(best.lift)}, which is not positive.`];
  }
  return [];
}

export function evaluateReadiness(f: Fixture, items: string[]): Readiness {
  const blockers = evidenceBlockers(f);
  if (blockers.length) return { kind: 'blocked', blockers };
  const failing = campaignViabilityFailures(f, items);
  if (failing.length) return { kind: 'no_campaign', failing };
  return { kind: 'ready', summary: RECOMMENDATION };
}

/** A plan that can be sent for approval. */
export function planProblems(f: Fixture, plan: Plan): string[] {
  const problems: string[] = [];
  if (!plan.items.length) problems.push('Choose at least one item.');
  if (!includedOffers(plan).length) problems.push('Choose at least one offer.');
  if (!Object.values(plan.channels).some(Boolean)) problems.push('Choose at least one channel.');
  const available = availableFor(f, plan.items);
  const size = testSizeOf(f, plan);
  if (plan.items.length && (size <= 0 || size > available)) {
    problems.push(`Test size must be between 1 and ${available.toLocaleString('en-US')} owners.`);
  }
  for (const [id, e] of Object.entries(plan.emails)) {
    if (e && (!e.subject.trim() || !e.body.trim() || !e.button.trim())) {
      problems.push(`The $${id.slice(1)} email needs a subject, a message and a button label.`);
    }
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
  if (ctx.approvedVersion === null || ctx.approvedMax === null) return { ok: false, reason: 'Approval is missing.' };
  if (ctx.approvedVersion !== ctx.proposalVersion) {
    return { ok: false, reason: `Approval covers v${ctx.approvedVersion}, but the proposal is now v${ctx.proposalVersion}.` };
  }
  if (testSizeOf(f, plan) > ctx.approvedMax) return { ok: false, reason: 'The test is larger than the approved maximum.' };
  const problems = planProblems(f, plan);
  if (problems.length) return { ok: false, reason: problems[0] };
  const readiness = evaluateReadiness(f, plan.items);
  if (readiness.kind !== 'ready') return { ok: false, reason: `Pre-launch recheck failed (${readiness.kind}).` };
  return { ok: true };
}

/** Expanding is allowed only while running and only within the approved maximum. */
export function checkExpand(contacted: number, approvedMax: number | null, expanded: boolean): LaunchCheck {
  if (approvedMax === null) return { ok: false, reason: 'Approval is missing.' };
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

import { expect, test as base, type Page } from '@playwright/test';

/** Every test fails on console errors, page errors or any missing asset. */
const test = base.extend<{ problems: string[] }>({
  problems: async ({ page }, use) => {
    const problems: string[] = [];
    page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));
    page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
    page.on('response', (r) => r.status() >= 400 && problems.push(`HTTP ${r.status()} ${r.url()}`));
    await use(problems);
    expect(problems).toEqual([]);
  },
});

const OPEN = 'Investigate these 12 items';
const decision = (page: Page) => page.locator('aside.decision');
const panel = (page: Page) => page.locator('.panel');
const btn = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const stored = (page: Page) => page.evaluate(() => JSON.parse(sessionStorage.getItem('archive-demo:alder-ridge:state') ?? 'null'));
const rows = (page: Page) => page.locator('.opp-table tbody tr:not(.cut-row)');

async function start(page: Page) {
  await page.goto('./');
  await btn(page, 'Start the demo').click();
}

async function toPlan(page: Page) {
  await btn(page, OPEN).click();
  await expect(btn(page, 'Review trade-in plans')).toBeVisible({ timeout: 3000 });
  await btn(page, 'Review trade-in plans').click();
  await expect(btn(page, 'Request approval')).toBeVisible();
}

async function toPending(page: Page) {
  await toPlan(page);
  await btn(page, 'Request approval').click();
  await expect(decision(page)).toContainText('Simulated approver');
}

async function approve(page: Page) {
  await page.getByRole('checkbox', { name: /I approve the audience/ }).check();
  await page.getByRole('checkbox', { name: /I approve the offer/ }).check();
  await btn(page, 'Approve offer and audience').click();
  await expect(btn(page, /^Launch test to/)).toBeVisible();
}

test('opens with framing, then lands on Alder Ridge’s ranked opportunities', async ({ page, problems }) => {
  void problems;
  await page.goto('./');
  const dialog = page.getByRole('dialog', { name: 'Growth agent: Demand-informed inventory acquisition' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Brands are willing to share information about past buyers');
  await btn(page, 'Start the demo').click();
  await expect(dialog).toBeHidden();

  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Alder Ridge/Growth agents/Demand-informed inventory acquisition');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Launch trade-in campaigns on 12 supply-constrained items.');
  const strip = page.getByRole('region', { name: 'This week at a glance' });
  for (const t of ['23', '12', '+$16,168', '$6,543', '+$13,306', '$12,772']) await expect(strip).toContainText(t);
  await expect(rows(page)).toHaveCount(23);
  await expect(page.locator('.opp-table tbody input:checked')).toHaveCount(12);
  await expect(page.locator('.cut-row')).toContainText('Recommended cut line');
  await expect(rows(page).first()).toContainText('Women’s long down coat');

  // The framing can be reopened, and stays closed across a refresh.
  await page.reload();
  await expect(dialog).toBeHidden();
  await btn(page, 'About this demo').click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('multi-select changes the set, and past runs offer follow-up actions', async ({ page, problems }) => {
  void problems;
  await start(page);
  await page.getByRole('checkbox', { name: 'Include Women’s sherpa fleece' }).uncheck();
  await expect(page.locator('.select-bar')).toContainText('11 selected');
  await expect(btn(page, 'Investigate 11 selected items')).toBeVisible();
  await page.getByRole('checkbox', { name: 'Include Men’s rain shell' }).check();
  await expect(page.locator('.select-bar')).toContainText('12 selected');
  await expect(btn(page, 'Investigate 12 selected items')).toBeVisible();
  await btn(page, 'Select recommended').click();
  await expect(btn(page, OPEN)).toBeVisible();

  await page.getByRole('button', { name: /^Past runs/ }).click();
  await expect(page.locator('.runs-table tbody tr')).toHaveCount(6);
  await btn(page, 'Expand to 4,200 more owners').click();
  await expect(page.locator('.runs-table')).toContainText('Expansion scheduled. Simulated.');
});

test('full walkthrough: investigate, plan, approve, test, go bigger, results', async ({ page, problems }) => {
  void problems;
  await start(page);
  await btn(page, OPEN).click();
  await expect(page.locator('[data-finding]')).toHaveCount(3, { timeout: 2500 });
  await expect(page.locator('[data-finding]').nth(1)).toHaveAttribute('data-finding', 'owners');
  await expect(page.locator('[data-finding="demand"]')).toContainText('848 items of unmet demand');
  await expect(page.locator('[data-finding="demand"] .item-table tbody tr')).toHaveCount(12);
  await expect(page.locator('[data-finding="owners"]')).toContainText('58,434');
  await expect(page.locator('[data-finding="qualification"]')).toContainText('about 17 items');
  await expect(decision(page)).toContainText('Test trade-in bonuses with eligible past buyers.');

  // The item filter narrows the set and the findings follow.
  await page.locator('.picker summary').click();
  await page.locator('.picker').getByRole('checkbox', { name: 'Women’s sherpa fleece' }).uncheck();
  await expect(page.locator('.case h1')).toHaveText('11 items with more demand than supply');
  await expect(page.locator('[data-finding="demand"] .item-table tbody tr')).toHaveCount(11);
  await btn(page, 'Select recommended').click();
  await expect(page.locator('.case h1')).toHaveText('12 items with more demand than supply');
  await page.locator('.picker summary').click();

  await btn(page, 'Review trade-in plans').click();
  await expect(page.locator('.offer-card')).toHaveCount(3);
  await expect(page.locator('.offer-card').filter({ hasText: 'Recommended' })).toContainText('$10 bonus');
  await expect(decision(page)).toContainText('+$4,042');

  // Two offers: a split appears and both emails are editable.
  await page.locator('.offer-card').filter({ hasText: '$20 bonus' }).getByRole('checkbox').check();
  await expect(page.getByRole('group', { name: 'Split the test audience' })).toBeVisible();
  await expect(page.locator('.email-edit')).toHaveCount(2);
  await page.locator('.offer-card').filter({ hasText: '$20 bonus' }).getByRole('checkbox').uncheck();

  // Postcards make the plan lose money.
  await page.getByRole('checkbox', { name: /Postcard/ }).check();
  await expect(decision(page).locator('.decision-numbers')).toContainText('Net benefit−$');
  await page.getByRole('checkbox', { name: /Postcard/ }).uncheck();

  // A custom size, then back to a preset.
  await page.getByRole('radio', { name: /Custom/ }).check();
  await page.getByRole('textbox', { name: 'Owners to contact first' }).fill('5000');
  await page.getByRole('textbox', { name: 'Owners to contact first' }).press('Enter');
  await expect(decision(page)).toContainText('starting with 5,000 owners');
  await page.getByRole('radio', { name: /25%/ }).check();
  await expect(decision(page)).toContainText('starting with 11,687 owners');

  // Edit the email, then send a test to yourself with chosen items.
  await expect(page.getByRole('textbox', { name: 'Subject' })).toHaveValue('Earn a $10 bonus and give your old gear a better home');
  await page.getByRole('textbox', { name: 'Subject' }).fill('Your old jacket could earn you $10 more');
  await expect(page.locator('.email-edit')).toContainText('Edited');
  await btn(page, 'Send me a test email').click();
  const pv = page.getByRole('dialog', { name: 'Send me a test email' });
  await expect(pv).toBeVisible();
  await pv.getByRole('checkbox', { name: 'Women’s snow boot' }).check();
  await expect(pv.locator('.email-items li')).toHaveCount(3);
  await expect(pv).toContainText('Your old jacket could earn you $10 more');
  await pv.getByRole('button', { name: 'Send test email' }).click();
  await expect(pv).toContainText('Sent to you@alderridge.example');
  await pv.getByRole('button', { name: 'Close' }).click();
  await expect(pv).toBeHidden();

  await btn(page, 'Request approval').click();
  await expect(page.getByRole('heading', { name: 'Approve proposal v1?' })).toBeVisible();
  await expect(panel(page)).toContainText('One test to unlock supply on 12 items');
  await expect(panel(page).locator('.guardrails')).toContainText('legal and privacy teams approved the offer template');
  await expect(panel(page).locator('.headline-grid')).toContainText('+$4,042');
  await btn(page, 'Preview the email').click();
  await expect(page.getByRole('dialog', { name: 'Send me a test email' }).locator('.email')).toContainText('Your old jacket could earn you $10 more');
  await page.keyboard.press('Escape');
  await approve(page);

  await btn(page, 'Launch test to 11,687 owners').click();
  await expect(decision(page)).toContainText('105 owners signed up in 5 days');
  await expect(panel(page)).toContainText('137–175 items');
  await btn(page, 'Expand to 35,060 more owners').click();
  await expect(panel(page)).toContainText('Expanded to 35,060 more owners.');
  await expect(decision(page)).toContainText('46,747');

  await btn(page, 'View day 45 results').click();
  await expect(decision(page)).toContainText('It paid for itself. Keep these items in next week’s run.');
  for (const t of ['+$17,522', '600', '4 ×', 'Items added, by product']) await expect(panel(page)).toContainText(t);
  await btn(page, 'Back to opportunities').click();
  await expect(page.locator('.agent-brief')).toContainText('Results in');
  await page.getByRole('button', { name: /^Past runs/ }).click();
  await expect(page.locator('.runs-table tr.this-week')).toContainText('+$17,522');
});

test('return for revision clears approvals; a changed plan goes back as v2', async ({ page, problems }) => {
  void problems;
  await start(page);
  await toPending(page);
  await page.getByRole('checkbox', { name: /I approve the offer/ }).check();
  await btn(page, 'Return for revision').click();
  await expect(btn(page, 'Request approval')).toBeVisible();
  await page.getByRole('checkbox', { name: /Targeted ads/ }).check();
  await btn(page, 'Request approval').click();
  await expect(page.getByRole('heading', { name: 'Approve proposal v2?' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /I approve the offer/ })).not.toBeChecked();
});

test('approval gating, approved maximum, locked selection, and revising after approval', async ({ page, problems }) => {
  void problems;
  await start(page);
  await toPending(page);
  const approveBtn = btn(page, 'Approve offer and audience');
  await expect(approveBtn).toBeDisabled();
  await page.getByRole('checkbox', { name: /I approve the audience/ }).check();
  await expect(approveBtn).toBeDisabled();
  await page.getByRole('checkbox', { name: /I approve the offer/ }).check();
  await page.getByRole('radio', { name: /11,687 owners \(the starting size/ }).check();
  await approveBtn.click();

  // The selection is locked while a proposal covers it.
  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('button', { name: 'Demand-informed inventory acquisition' }).click();
  await expect(page.locator('.opp-table tbody input').first()).toBeDisabled();
  await btn(page, 'Continue this week’s campaign').click();

  await btn(page, 'Launch test to 11,687 owners').click();
  await expect(btn(page, /^Expand to/)).toHaveCount(0);
  await expect(panel(page)).toContainText('already reaches everyone the approver allowed');

  await btn(page, 'Reset demo').click();
  await btn(page, 'Start the demo').click();
  await toPending(page);
  await approve(page);
  await btn(page, 'Revise plan').click();
  await expect(btn(page, 'Request approval')).toBeVisible();
  expect((await stored(page)).approvedVersion).toBeNull();
});

test('double-click launch records a single send', async ({ page, problems }) => {
  void problems;
  await start(page);
  await toPending(page);
  await approve(page);
  await btn(page, /^Launch test to/).dblclick();
  await expect(decision(page)).toContainText('signed up in 5 days');
  const s = await stored(page);
  expect(s.sendRecords).toBe(1);
  expect(s.sendCount).toBe(11687);
  expect(s.log.filter((e: { text: string }) => e.text.startsWith('Launched')).length).toBe(1);
});

test('refresh after launch resumes safely without a second send', async ({ page, problems }) => {
  void problems;
  await start(page);
  await toPending(page);
  await approve(page);
  await page.reload();
  await expect(btn(page, /^Launch test to/)).toBeVisible();
  expect((await stored(page)).sendCount).toBe(0);
  await btn(page, /^Launch test to/).click();
  await page.reload();
  await expect(decision(page)).toContainText('signed up in 5 days');
  expect((await stored(page)).sendRecords).toBe(1);
  await page.getByRole('button', { name: 'Trade-in plan' }).click();
  await expect(page.locator('.offer-card input').first()).toBeDisabled();
});

test('reset from results restores the opening state', async ({ page, problems }) => {
  void problems;
  await start(page);
  await toPending(page);
  await approve(page);
  await btn(page, /^Launch test to/).click();
  await btn(page, 'View day 45 results').click();
  await btn(page, 'Reset demo').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await btn(page, 'Start the demo').click();
  await expect(btn(page, OPEN)).toBeVisible();
  const s = await stored(page);
  expect(s).toMatchObject({ stage: 'new', view: 'dashboard', sendCount: 0, log: [] });
});

test('reset during investigation cannot resurrect an old result', async ({ page, problems }) => {
  void problems;
  await start(page);
  await btn(page, OPEN).click();
  await btn(page, 'Reset demo').click();
  await page.waitForTimeout(2200);
  await btn(page, 'Start the demo').click();
  await expect(btn(page, OPEN)).toBeVisible();
  expect((await stored(page)).stage).toBe('new');
});

test('breadcrumb returns to the dashboard and keeps progress', async ({ page, problems }) => {
  void problems;
  await start(page);
  await toPlan(page);
  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('button', { name: 'Demand-informed inventory acquisition' }).click();
  await expect(page.locator('.agent-brief')).toContainText('Plan in review');
  await btn(page, 'Continue this week’s campaign').click();
  await expect(btn(page, 'Request approval')).toBeVisible();
});

test('reduced motion shows findings instantly; keyboard can drive the opening', async ({ page, problems }) => {
  void problems;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page);
  await btn(page, OPEN).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-finding]')).toHaveCount(3, { timeout: 300 });
  await btn(page, 'Review trade-in plans').focus();
  await page.keyboard.press('Enter');
  await expect(btn(page, 'Request approval')).toBeVisible();
});

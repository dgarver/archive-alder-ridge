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

const decision = (page: Page) => page.locator('aside.decision');
const panel = (page: Page) => page.locator('.panel');
const btn = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const stored = (page: Page) => page.evaluate(() => JSON.parse(sessionStorage.getItem('archive-demo:alder-ridge:state') ?? 'null'));

async function start(page: Page) {
  await page.goto('./');
  await btn(page, 'Start the demo').click();
}

async function toPlan(page: Page) {
  await btn(page, 'Open investigation').click();
  await expect(btn(page, 'Review trade-in plans')).toBeVisible({ timeout: 3000 });
  await btn(page, 'Review trade-in plans').click();
  await expect(btn(page, 'Request brand approval')).toBeVisible();
}

async function toPending(page: Page) {
  await toPlan(page);
  await btn(page, 'Request brand approval').click();
  await expect(decision(page)).toContainText('Simulated brand reviewer');
}

async function approve(page: Page) {
  await page.getByRole('checkbox', { name: /I approve the audience/ }).check();
  await page.getByRole('checkbox', { name: /I approve the offer/ }).check();
  await btn(page, 'Approve offer and audience').click();
  await expect(btn(page, /^Launch test to/)).toBeVisible();
}

test('opens with framing, then lands on the opportunities dashboard', async ({ page, problems }) => {
  void problems;
  await page.goto('./');
  const dialog = page.getByRole('dialog', { name: 'Demand-informed inventory acquisition' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('synthetic');
  await expect(dialog).toContainText('The brand will share what it knows about past buyers');
  await btn(page, 'Start the demo').click();
  await expect(dialog).toBeHidden();

  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Growth agent/Demand-informed inventory acquisition');
  await expect(page.locator('.opp')).toHaveCount(5);
  const first = page.locator('.opp').first();
  await expect(first).toContainText('Agent’s pick');
  await expect(first).toContainText('Alder Ridge · Women’s insulated jacket');
  for (const t of ['1,240', '8,420', '$1,000', '+$1,524', 'High confidence']) await expect(first).toContainText(t);
  await expect(page.locator('.opp').nth(1)).toContainText('Also worth a look');
  await expect(page.locator('.opp.preview button')).toHaveCount(0);

  // The framing can be reopened, and stays closed across a refresh.
  await page.reload();
  await expect(dialog).toBeHidden();
  await btn(page, 'About this demo').click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('full walkthrough: investigate, plan, approve, test, go bigger, results', async ({ page, problems }) => {
  void problems;
  await start(page);
  await btn(page, 'Open investigation').click();
  await expect(page.locator('[data-finding]')).toHaveCount(3, { timeout: 2500 });
  await expect(page.locator('[data-finding="demand"]')).toContainText('151 jackets of unmet demand');
  await expect(page.locator('[data-finding="qualification"]')).toContainText('about 3 jackets');
  await expect(page.locator('[data-finding="owners"]')).toContainText('8,420');
  await expect(decision(page)).toContainText('Test trade-in bonuses with eligible past buyers.');

  await btn(page, 'Review trade-in plans').click();
  await expect(page.locator('.offer-card')).toHaveCount(3);
  await expect(page.locator('.offer-card').filter({ hasText: 'Recommended' })).toContainText('$10 bonus');
  await expect(decision(page)).toContainText('+$712');

  // Two offers: a split appears and both emails are editable.
  await page.locator('.offer-card').filter({ hasText: '$20 bonus' }).getByRole('checkbox').check();
  await expect(page.getByRole('group', { name: 'Split the test audience' })).toBeVisible();
  await expect(page.locator('.email-edit')).toHaveCount(2);
  await page.locator('.offer-card').filter({ hasText: '$20 bonus' }).getByRole('checkbox').uncheck();

  // Postcards make the plan lose money.
  await page.getByRole('checkbox', { name: /Postcard/ }).check();
  await expect(decision(page).locator('.decision-numbers')).toContainText('Net benefit−$');
  await page.getByRole('checkbox', { name: /Postcard/ }).uncheck();

  // Edit the email.
  await page.getByRole('textbox', { name: 'Subject' }).fill('One more season for your jacket');
  await expect(page.locator('.email-edit')).toContainText('Edited');

  await btn(page, 'Request brand approval').click();
  await expect(page.getByRole('heading', { name: 'Approve proposal v1?' })).toBeVisible();
  await expect(panel(page)).toContainText('One more season for your jacket');
  await approve(page);

  await btn(page, 'Launch test to 3,368 owners').click();
  await expect(decision(page)).toContainText('32 owners signed up in 5 days');
  await expect(panel(page)).toContainText('42–54 jackets');
  await btn(page, 'Expand to 3,368 more owners').click();
  await expect(panel(page)).toContainText('Expanded to 3,368 more owners.');
  await expect(decision(page)).toContainText('6,736');

  await btn(page, 'View day 45 results').click();
  await expect(decision(page)).toContainText('It paid for itself. Try it on similar items.');
  for (const t of ['+$1,736', '$0.42', '$0.17', '$624', '94', '4 ×']) await expect(panel(page)).toContainText(t);
  await btn(page, 'Back to opportunities').click();
  await expect(page.locator('.opp').first()).toContainText('Results in');
});

test('return for revision clears approvals; a changed plan goes back as v2', async ({ page, problems }) => {
  void problems;
  await start(page);
  await toPending(page);
  await page.getByRole('checkbox', { name: /I approve the offer/ }).check();
  await btn(page, 'Return for revision').click();
  await expect(btn(page, 'Request brand approval')).toBeVisible();
  await page.getByRole('checkbox', { name: /Targeted ads/ }).check();
  await btn(page, 'Request brand approval').click();
  await expect(page.getByRole('heading', { name: 'Approve proposal v2?' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /I approve the offer/ })).not.toBeChecked();
});

test('approval gating, approved maximum, and revising after approval', async ({ page, problems }) => {
  void problems;
  await start(page);
  await toPending(page);
  const approveBtn = btn(page, 'Approve offer and audience');
  await expect(approveBtn).toBeDisabled();
  await page.getByRole('checkbox', { name: /I approve the audience/ }).check();
  await expect(approveBtn).toBeDisabled();
  await page.getByRole('checkbox', { name: /I approve the offer/ }).check();
  await page.getByRole('radio', { name: /3,368 owners \(the starting size/ }).check();
  await approveBtn.click();
  await btn(page, 'Launch test to 3,368 owners').click();
  await expect(btn(page, /^Expand to/)).toHaveCount(0);
  await expect(panel(page)).toContainText('already reaches everyone the brand approved');

  await btn(page, 'Reset demo').click();
  await btn(page, 'Start the demo').click();
  await toPending(page);
  await approve(page);
  await btn(page, 'Revise plan').click();
  await expect(btn(page, 'Request brand approval')).toBeVisible();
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
  expect(s.sendCount).toBe(3368);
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
  await expect(btn(page, 'Open investigation')).toBeVisible();
  const s = await stored(page);
  expect(s).toMatchObject({ stage: 'new', view: 'dashboard', sendCount: 0, log: [] });
});

test('reset during investigation cannot resurrect an old result', async ({ page, problems }) => {
  void problems;
  await start(page);
  await btn(page, 'Open investigation').click();
  await btn(page, 'Reset demo').click();
  await page.waitForTimeout(2200);
  await btn(page, 'Start the demo').click();
  await expect(btn(page, 'Open investigation')).toBeVisible();
  expect((await stored(page)).stage).toBe('new');
});

test('breadcrumb returns to the dashboard and keeps progress', async ({ page, problems }) => {
  void problems;
  await start(page);
  await toPlan(page);
  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('button', { name: 'Demand-informed inventory acquisition' }).click();
  await expect(page.locator('.opp').first()).toContainText('Plan in review');
  await btn(page, 'Continue').click();
  await expect(btn(page, 'Request brand approval')).toBeVisible();
});

test('reduced motion shows findings instantly; keyboard can drive the opening', async ({ page, problems }) => {
  void problems;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page);
  await btn(page, 'Open investigation').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-finding]')).toHaveCount(3, { timeout: 300 });
  await btn(page, 'Review trade-in plans').focus();
  await page.keyboard.press('Enter');
  await expect(btn(page, 'Request brand approval')).toBeVisible();
});

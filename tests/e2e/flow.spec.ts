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
const btn = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });

async function investigate(page: Page) {
  await btn(page, 'Investigate shortage').click();
  await expect(btn(page, 'Review trade-in plan')).toBeVisible({ timeout: 3000 });
}

async function intake(page: Page, value: '0' | '72') {
  await page.getByRole('button', { name: 'Investigation' }).click().catch(() => {});
  await page.getByRole('radio', { name: value, exact: true }).check();
}

async function toPending(page: Page) {
  await investigate(page);
  await btn(page, 'Review trade-in plan').click();
  await btn(page, 'Request brand approval').click();
  await expect(decision(page)).toContainText('Simulated brand reviewer view');
}

async function approve(page: Page) {
  await page.getByRole('checkbox', { name: /I confirm the audience/ }).check();
  await page.getByRole('checkbox', { name: /I confirm the offer/ }).check();
  await btn(page, 'Approve offer and audience').click();
  await expect(btn(page, 'Launch simulated test')).toBeVisible();
}

const stored = (page: Page) => page.evaluate(() => JSON.parse(sessionStorage.getItem('archive-demo:alder-ridge:state') ?? 'null'));

test.beforeEach(async ({ page }) => {
  await page.goto('./');
});

test('opens directly on the case with the three anchor numbers', async ({ page, problems }) => {
  void problems;
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Should we ask for more jackets?');
  const metrics = page.locator('.metrics');
  await expect(metrics).toContainText('1,240');
  await expect(metrics).toContainText('4');
  await expect(metrics).toContainText('3.2 days');
  await expect(page.getByText('Demo · Synthetic data').first()).toBeVisible();
  await expect(decision(page)).toContainText('Do we need more supply, or is inventory already on its way?');
  await expect(page.getByText('Forecast lift')).toHaveCount(0);
  await expect(page.getByRole('img', { name: /jacket/ })).toBeVisible();
});

test('full presenter path, including the warehouse check', async ({ page, problems }) => {
  void problems;
  await btn(page, 'Investigate shortage').click();
  await expect(page.locator('[data-finding]')).toHaveCount(5, { timeout: 2500 });
  await expect(btn(page, 'Review trade-in plan')).toBeVisible();
  await expect(decision(page)).toContainText('The jackets are visible, they sell quickly, and no matching stock is scheduled.');

  // Evidence rows expand.
  await page.locator('[data-finding="owners"] summary').click();
  await expect(page.locator('[data-finding="owners"]')).toContainText('8,420 eligible owners');

  // 0 → 72: hold, drafted ops task, campaign action hidden.
  await intake(page, '72');
  await expect(decision(page)).toContainText('Hold outreach. Confirm when 72 jackets can go live.');
  await expect(decision(page)).toContainText('Resale Ops — confirm sellable counts by size and expected listing date tomorrow.');
  await expect(decision(page)).toContainText('Not sent');
  await expect(btn(page, 'Review trade-in plan')).toHaveCount(0);
  await expect(page.locator('[data-finding="intake"]')).toContainText('40 M and 32 L');
  // 72 → 0: eligible again.
  await intake(page, '0');
  await expect(btn(page, 'Review trade-in plan')).toBeVisible();

  await btn(page, 'Review trade-in plan').click();
  await expect(page.getByText('Forecast lift', { exact: false }).first()).toBeVisible();
  await expect(page.locator('.panel')).toContainText('$2,636');
  await expect(page.locator('.panel')).toContainText('$1,112');
  await expect(page.locator('.panel')).toContainText('−$397');
  await expect(page.locator('.panel')).toContainText('$1,100 maximum extra credit');
  for (const s of ['Audience', 'Email preview', 'How this was calculated']) {
    await page.locator('details.section > summary', { hasText: s }).click();
  }
  await expect(page.locator('.panel')).toContainText('Give your insulated jacket another season');
  await expect(page.locator('.panel')).toContainText('1,684');

  await btn(page, 'Request brand approval').click();
  await expect(decision(page)).toContainText('No one has been contacted.');
  await approve(page);
  await expect(decision(page)).toContainText('Approved · v1');
  await expect(page.locator('.log')).toContainText('Brand reviewer (simulated)');

  await btn(page, 'Launch simulated test').click();
  await expect(decision(page)).toContainText('6,736 simulated emails · 1,684 held out');
  await expect(page.locator('.panel')).toContainText('$240');
  await expect(page.getByRole('radio', { name: '72', exact: true })).toHaveCount(0); // investigation tab not shown

  await btn(page, 'View day 45 results').click();
  await expect(decision(page)).toContainText('Repeat once before expanding.');
  await expect(decision(page)).toContainText('$1,842');
  const panel = page.locator('.panel');
  for (const t of ['$0.44', '$0.17', '$2,954', '$278', '$648', '104', '$960', '9 days', '18 min']) await expect(panel).toContainText(t);
  await expect(panel).toContainText('four times larger');
  await expect(panel).toContainText('illustrative');
});

test('return for revision clears approvals', async ({ page, problems }) => {
  void problems;
  await toPending(page);
  await page.getByRole('checkbox', { name: /I confirm the offer/ }).check();
  await btn(page, 'Return for revision').click();
  await expect(btn(page, 'Request brand approval')).toBeVisible();
  await expect(decision(page)).not.toContainText('Simulated brand reviewer view');
  await btn(page, 'Request brand approval').click();
  await expect(page.getByRole('checkbox', { name: /I confirm the offer/ })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: /I confirm the audience/ })).not.toBeChecked();
});

test('approval needs both confirmations, and an input change after approval requires fresh approval', async ({ page, problems }) => {
  void problems;
  await toPending(page);
  const approveBtn = btn(page, 'Approve offer and audience');
  await expect(approveBtn).toBeDisabled();
  await page.getByRole('checkbox', { name: /I confirm the audience/ }).check();
  await expect(approveBtn).toBeDisabled();
  await page.getByRole('checkbox', { name: /I confirm the offer/ }).check();
  await expect(approveBtn).toBeEnabled();
  await approveBtn.click();
  await expect(btn(page, 'Launch simulated test')).toBeVisible();

  await intake(page, '72');
  await expect(decision(page)).toContainText('Hold outreach');
  await expect(decision(page)).toContainText('previous approval no longer applies');
  await expect(btn(page, 'Launch simulated test')).toHaveCount(0);
  await intake(page, '0');
  await btn(page, 'Review trade-in plan').click();
  await expect(decision(page)).toContainText('Proposal v2');
  await btn(page, 'Request brand approval').click();
  await expect(btn(page, 'Approve offer and audience')).toBeDisabled();
  await approve(page);
  await expect(decision(page)).toContainText('Approved · v2');
  expect((await stored(page)).sendCount).toBe(0);
});

test('double-click launch records a single send', async ({ page, problems }) => {
  void problems;
  await toPending(page);
  await approve(page);
  await btn(page, 'Launch simulated test').dblclick();
  await expect(decision(page)).toContainText('6,736 simulated emails');
  const s = await stored(page);
  expect(s.sendRecords).toBe(1);
  expect(s.sendCount).toBe(6736);
  expect(s.log.filter((e: { text: string }) => e.text.startsWith('Launched')).length).toBe(1);
});

test('refresh after launch resumes safely without a second send', async ({ page, problems }) => {
  void problems;
  await toPending(page);
  await approve(page);
  await page.reload();
  // Refresh never launches.
  await expect(btn(page, 'Launch simulated test')).toBeVisible();
  expect((await stored(page)).sendCount).toBe(0);
  await btn(page, 'Launch simulated test').click();
  await page.reload();
  await expect(decision(page)).toContainText('6,736 simulated emails · 1,684 held out');
  await page.getByRole('button', { name: 'Investigation' }).click();
  await expect(page.getByRole('radio', { name: '72', exact: true })).toBeDisabled();
  await expect(page.locator('.demo-input')).toContainText('Locked after launch');
  const s = await stored(page);
  expect(s.sendRecords).toBe(1);
});

test('reset from results restores the opening state', async ({ page, problems }) => {
  void problems;
  await toPending(page);
  await approve(page);
  await btn(page, 'Launch simulated test').click();
  await btn(page, 'View day 45 results').click();
  await expect(decision(page)).toContainText('Repeat once before expanding.');
  await btn(page, 'Reset demo').click();
  await expect(btn(page, 'Investigate shortage')).toBeVisible();
  await expect(page.locator('.tabs')).toHaveCount(0);
  const s = await stored(page);
  expect(s.stage).toBe('detected');
  expect(s.sendCount).toBe(0);
  expect(s.log).toEqual([]);
  await page.reload();
  await expect(btn(page, 'Investigate shortage')).toBeVisible();
});

test('reset during investigation cannot resurrect an old result', async ({ page, problems }) => {
  void problems;
  await btn(page, 'Investigate shortage').click();
  await expect(decision(page)).toContainText('Investigating the shortage');
  await btn(page, 'Reset demo').click();
  await page.waitForTimeout(2500);
  await expect(btn(page, 'Investigate shortage')).toBeVisible();
  await expect(btn(page, 'Review trade-in plan')).toHaveCount(0);
  expect((await stored(page)).stage).toBe('detected');
});

test('reduced motion shows findings instantly', async ({ page, problems }) => {
  void problems;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await btn(page, 'Investigate shortage').click();
  await expect(page.locator('[data-finding]')).toHaveCount(5, { timeout: 200 });
  await expect(btn(page, 'Review trade-in plan')).toBeVisible({ timeout: 200 });
});

test('keyboard alone can drive the opening steps', async ({ page, problems }) => {
  void problems;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await btn(page, 'Investigate shortage').focus();
  await page.keyboard.press('Enter');
  await btn(page, 'Review trade-in plan').focus();
  await page.keyboard.press('Enter');
  await expect(btn(page, 'Request brand approval')).toBeVisible();
});

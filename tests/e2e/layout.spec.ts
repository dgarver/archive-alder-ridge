import { expect, test, type Page } from '@playwright/test';

/** At every stage: no horizontal overflow, and no interactive controls overlap or clip. */
async function assertLayout(page: Page, label: string) {
  const vw = page.viewportSize()!.width;
  const report = await page.evaluate((vw) => {
    const issues: string[] = [];
    const doc = document.documentElement;
    // innerWidth can grow on mobile when content overflows, so compare against the device viewport.
    if (window.innerWidth > vw || doc.scrollWidth > vw + 1) issues.push(`horizontal overflow ${doc.scrollWidth} > ${vw}`);
    const els = [...document.querySelectorAll<HTMLElement>('button, input, summary, .segmented label, .tag')].filter((e) => {
      const r = e.getBoundingClientRect();
      const st = getComputedStyle(e);
      return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && st.opacity !== '0';
    });
    const rects = els.map((e) => ({ e, r: e.getBoundingClientRect() }));
    for (const { e, r } of rects) {
      if (r.left < -1 || r.right > vw + 1) issues.push(`clipped: ${e.textContent?.trim().slice(0, 40)}`);
      if (e.scrollWidth > e.clientWidth + 2 && e.tagName === 'BUTTON') issues.push(`text overflow: ${e.textContent?.trim()}`);
    }
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i];
        const b = rects[j];
        if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
        const ox = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const oy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (ox > 1 && oy > 1) issues.push(`overlap: "${a.e.textContent?.trim().slice(0, 30)}" × "${b.e.textContent?.trim().slice(0, 30)}"`);
      }
    }
    return issues;
  }, vw);
  expect(report, label).toEqual([]);
}

test('no overlap or clipping at any stage', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const shot = async (name: string, check = true) => {
    if (check) await assertLayout(page, name);
    await page.screenshot({ path: `test-results/screens/${info.project.name}-${name}.png`, fullPage: false });
  };
  const click = (name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).click();
  await shot('0-intro', false);
  await click('Start the demo');
  await shot('1-dashboard');
  await page.mouse.wheel(0, 600);
  await shot('1b-dashboard-scrolled');
  await page.mouse.wheel(0, 1400);
  await shot('1c-dashboard-cut');
  await page.getByRole('button', { name: /^Past runs/ }).click();
  await shot('1d-past-runs');
  await page.getByRole('button', { name: /^This week/ }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await click('Investigate these 12 items');
  await shot('2-investigation');
  await page.mouse.wheel(0, 700);
  await shot('2b-investigation-scrolled');
  await page.mouse.wheel(0, 900);
  await shot('2c-investigation-items');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator('.picker summary').click();
  await shot('2d-item-filter', false);
  await page.locator('.picker summary').click();
  await click('Review trade-in plans');
  await page.locator('.offer-card').filter({ hasText: '$20 bonus' }).getByRole('checkbox').check();
  await shot('3-plan');
  await page.mouse.wheel(0, 900);
  await shot('3b-plan-scrolled');
  await page.mouse.wheel(0, 900);
  await shot('3c-plan-email');
  await page.locator('.offer-card').filter({ hasText: '$20 bonus' }).getByRole('checkbox').uncheck();
  await click('Send me a test email');
  await shot('3d-test-email', false);
  await page.keyboard.press('Escape');
  await click('Request approval');
  await shot('4-pending');
  await page.getByRole('checkbox', { name: /audience/ }).check();
  await page.getByRole('checkbox', { name: /offer/ }).check();
  await click('Approve offer and audience');
  await shot('5-approved');
  await click(/^Launch test to/);
  await shot('6-day5');
  await page.mouse.wheel(0, 700);
  await shot('6b-day5-scrolled');
  await click(/^Expand to/);
  await click('View day 45 results');
  await shot('7-results');
  await page.mouse.wheel(0, 700);
  await shot('7b-results-scrolled');
});

test('primary action is visible without scrolling on the laptop viewport', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'laptop layout only');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await page.getByRole('button', { name: 'Start the demo' }).click();
  for (const name of ['Investigate these 12 items', 'Review trade-in plans', 'Request approval']) {
    const b = page.getByRole('button', { name, exact: true });
    await expect(b).toBeInViewport();
    await b.click();
  }
  await expect(page.getByRole('button', { name: 'Approve offer and audience' })).toBeInViewport();
});

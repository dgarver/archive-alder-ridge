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
  const shot = async (name: string) => {
    await assertLayout(page, name);
    await page.screenshot({ path: `test-results/screens/${info.project.name}-${name}.png`, fullPage: false });
  };
  await shot('1-detected');
  await page.getByRole('button', { name: 'Investigate shortage' }).click();
  await page.locator('[data-finding="intake"] summary').click();
  await shot('2-ready');
  await page.getByRole('radio', { name: '72', exact: true }).check();
  await shot('3-held');
  await page.getByRole('radio', { name: '0', exact: true }).check();
  await page.getByRole('button', { name: 'Review trade-in plan' }).click();
  await shot('4-review');
  for (const s of ['Audience', 'Email preview', 'How this was calculated']) await page.locator('details.section > summary', { hasText: s }).click();
  await assertLayout(page, 'review-expanded');
  await page.getByRole('button', { name: 'Request brand approval' }).click();
  await shot('5-pending');
  await page.getByRole('checkbox', { name: /audience/ }).check();
  await page.getByRole('checkbox', { name: /offer/ }).check();
  await page.getByRole('button', { name: 'Approve offer and audience' }).click();
  await shot('6-approved');
  await page.getByRole('button', { name: 'Launch simulated test' }).click();
  await shot('7-running');
  await page.getByRole('button', { name: 'View day 45 results' }).click();
  await page.locator('.log summary').click();
  await shot('8-measured');
});

test('primary action is visible without scrolling on the laptop viewport', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'laptop layout only');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const steps = ['Investigate shortage', 'Review trade-in plan', 'Request brand approval'];
  for (const name of steps) {
    const b = page.getByRole('button', { name, exact: true });
    await expect(b).toBeInViewport();
    await b.click();
  }
  await expect(page.getByRole('button', { name: 'Approve offer and audience' })).toBeInViewport();
});

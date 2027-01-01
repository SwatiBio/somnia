import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
  });
  return errors;
}

async function assertNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, 'horizontal overflow in px').toBeLessThanOrEqual(1);
}

async function completeOnboarding(page: Page) {
  await page.goto('/');
  await expect(page).toHaveURL(/\/welcome$/);
  await expect(page.getByRole('heading', { name: 'Sleep in step with your body.' })).toBeVisible();
  for (let step = 1; step <= 5; step++) {
    await page.getByRole('button', { name: 'Continue' }).click();
  }
  await expect(page.getByRole('heading', { name: "Here's your starting plan" })).toBeVisible();
  await page.getByRole('button', { name: 'Start using Somnia' }).click();
  await expect(page).toHaveURL(/\/today$/);
}

test.describe('Somnia core journeys', () => {
  test('onboarding → today → planner 3 pm → log a sleep', async ({ page }) => {
    const errors = trackErrors(page);
    await completeOnboarding(page);

    // Today
    await expect(page.locator('#main').getByText('Saved on this device').first()).toBeVisible();
    await expect(page.locator('#main').getByTestId('companion')).toBeVisible();
    await expect(page.getByText('Wake 7:00 am')).toBeVisible();
    await expect(page.getByText("This week's focus")).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start this plan' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Open your REM plan' })).toBeVisible();
    await expect(page.getByText('More plans you can add')).toHaveCount(0);
    await assertNoHorizontalOverflow(page);

    // REM plan opens from the homepage button; it shows the moved sections and a way back.
    await page.getByRole('button', { name: 'Open your REM plan' }).click();
    await expect(page).toHaveURL(/\/plan$/);
    await expect(page.getByRole('heading', { name: 'Your REM plan' })).toBeVisible();
    await expect(page.getByText('What shifts your clock')).toBeVisible();
    await expect(page.getByText('More plans you can add')).toBeVisible();
    await page.getByRole('button', { name: 'Return to homepage' }).click();
    await expect(page).toHaveURL(/\/today$/);
    await assertNoHorizontalOverflow(page);

    // Planner
    await page.goto('/planner');
    // First visit shows the Planner tour once.
    await expect(page.getByRole('heading', { name: 'Plan a nap or a full sleep' })).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByRole('heading', { name: 'Built around 90-minute cycles' })).toBeVisible();
    await page.getByRole('button', { name: 'Skip' }).click();
    await expect(page.getByRole('heading', { name: 'Plan a nap or a full sleep' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Sleep planner' })).toBeVisible();
    await page.getByLabel('I want to sleep at').fill('3:00 pm');
    await expect(page.getByText('Recommended nap')).toBeVisible();
    await expect(page.getByText('4:45 pm').first()).toBeVisible();
    await expect(page.getByText(/chance to reach REM in the final third/i)).toBeVisible();
    await expect(page.getByText('Show other options')).toBeVisible();

    await page.getByRole('button', { name: 'Main sleep' }).click();
    await expect(page.getByText(/runs against your body clock/i)).toBeVisible();
    await page.getByRole('button', { name: 'Nap' }).click();
    await page.getByRole('button', { name: 'Auto' }).click();

    // Other options (including the daytime main-sleep line) are behind a single disclosure.
    await page.getByText('Show other options').click();
    await expect(page.getByText('3:20 pm')).toBeVisible();
    await expect(page.getByText(/Need a full night starting at 3:00 pm/i)).toBeVisible();
    await expect(page.getByText('9:15 pm')).toBeVisible();
    await expect(page.getByText('10:45 pm')).toBeVisible();
    await expect(page.getByText('12:15 am')).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // Add a manual sleep log from Today
    await page.goto('/today');
    await page.getByRole('button', { name: 'Add a sleep or nap' }).first().click();
    await expect(page.getByRole('heading', { name: 'Add a sleep or nap' })).toBeVisible();
    // Regression: the sheet dialog must be opaque, never transparent.
    const dialogBg = await page.locator('dialog[open]').evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(dialogBg).not.toBe('rgba(0, 0, 0, 0)');
    expect(dialogBg).not.toBe('transparent');
    expect(
      ['rgb(18, 18, 26)', 'oklch(0.185 0.016 285)'].includes(dialogBg),
      `dialog background was ${dialogBg}`,
    ).toBe(true);
    await page.getByRole('button', { name: 'Quality 4: Good' }).click();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Sleep saved on this device.')).toBeVisible();

    expect(errors, `console/page errors:\n${errors.join('\n')}`).toEqual([]);
  });

  test('seeded journey: rhythm, consistency, patterns, reports, plan, you', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/');
    await expect(page).toHaveURL(/\/welcome$/);

    await page.evaluate(() => (window as unknown as { __somniaSeedDemo: () => Promise<unknown> }).__somniaSeedDemo());
    await expect(page).toHaveURL(/\/today$/, { timeout: 15_000 });
    await expect(page.getByText('Sam', { exact: false }).first()).toBeVisible();
    await expect(page.getByText("This week's focus")).toBeVisible();
    await expect(page.getByRole('button', { name: 'Open your REM plan' })).toBeVisible();
    await expect(page.getByText('More plans you can add')).toHaveCount(0);

    // Clock (first visit shows the Rhythm tour once)
    await page.goto('/rhythm');
    await expect(page.getByRole('heading', { name: 'This is your 24-hour clock' })).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByRole('heading', { name: 'One tab at a time' })).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByRole('heading', { name: 'Estimates, not measurements' })).toBeVisible();
    await page.getByRole('button', { name: 'Got it' }).click();
    await expect(page.getByRole('heading', { name: 'Your rhythm', exact: true })).toBeVisible();
    await expect(page.getByText('Your body-clock markers')).toBeVisible();
    await expect(page.getByText('Melatonin rise').first()).toBeVisible();
    await expect(page.getByText('Your rhythm now')).toBeVisible();
    await expect(page.getByText('What shifts your clock')).toHaveCount(0);
    await assertNoHorizontalOverflow(page);

    // Consistency
    await page.goto('/rhythm/consistency');
    await expect(page.getByText('Regularity', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Night timing')).toBeVisible();
    await expect(page.getByText('Logging calendar')).toBeVisible();
    await expect(page.getByText('Wake-time spread')).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // Patterns
    await page.goto('/rhythm/patterns');
    await expect(page.getByRole('heading', { name: 'Unusual patterns' })).toBeVisible();
    const showAll = page.getByRole('button', { name: 'Show all patterns' });
    if (await showAll.count()) await showAll.click();
    await expect(page.getByText('Alcohol close to bedtime')).toBeVisible();
    await page.getByRole('button', { name: "That's true" }).first().click();
    await expect(page.getByText('Confirmed').first()).toBeVisible();

    await page.getByRole('button', { name: 'Log unusual event' }).click();
    await page.getByRole('button', { name: 'Stress', exact: true }).click();
    await page.getByRole('button', { name: 'Save event' }).click();
    await expect(page.getByText('Event logged on this device.')).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: 'Stress' }).first()).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // Reports
    await page.goto('/rhythm/reports');
    const firstReport = page.locator('a[href*="/rhythm/reports/"]').first();
    await expect(firstReport).toBeVisible();
    await firstReport.click();
    await expect(page.getByRole('button', { name: 'Copy summary' })).toBeVisible();
    await expect(page.getByText('Sleep duration').first()).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // Plan
    await page.goto('/plan');
    await expect(page.getByRole('heading', { name: 'Your REM plan' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Return to homepage' })).toBeVisible();
    await expect(page.getByText('What shifts your clock')).toBeVisible();
    await expect(page.getByText('More plans you can add')).toBeVisible();
    await expect(page.getByText('Recommendation library')).toBeVisible();
    await expect(page.getByText("This week's focus")).toBeVisible();
    await expect(page.getByText('Get light within an hour of waking').first()).toBeVisible();
    await page.getByRole('button', { name: 'Done today' }).click();
    await expect(page.getByText('Check-in saved.')).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // You: name the companion
    await page.goto('/you');
    await expect(page.getByRole('heading', { name: 'You', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Reset app and replay onboarding' })).toBeVisible();
    await page.getByLabel("Your cloud's name").fill('Nimbus');
    await expect(page.getByText('Nimbus today')).toBeVisible();
    await page.getByRole('button', { name: 'Save profile' }).click();
    await expect(page.getByText('Profile saved.')).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // Evidence and privacy
    await page.goto('/you/evidence');
    await expect(page.getByRole('heading', { name: 'Evidence and references' })).toBeVisible();
    await expect(page.getByText('R1', { exact: true })).toBeVisible();
    await page.goto('/you/privacy');
    await expect(page.getByRole('heading', { name: 'Privacy', exact: true })).toBeVisible();

    expect(errors, `console/page errors:\n${errors.join('\n')}`).toEqual([]);
  });

  test('offline: planner and navigation still work with the network off', async ({ page, context }) => {
    await page.goto('/');
    await page.evaluate(() => (window as unknown as { __somniaSeedDemo: () => Promise<unknown> }).__somniaSeedDemo());
    await expect(page).toHaveURL(/\/today$/);
    await context.setOffline(true);
    // Client-side navigation to the planner still works without network.
    await page.evaluate(() => {
      window.history.pushState({}, '', '/planner');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await expect(page.getByRole('heading', { name: 'Sleep planner' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Plan a nap or a full sleep' })).toBeVisible();
    await page.getByRole('button', { name: 'Skip' }).click();
    await page.getByLabel('I want to sleep at').fill('3:00 pm');
    await expect(page.getByText('4:45 pm').first()).toBeVisible();
    await context.setOffline(false);
  });

  test('accessibility: zero serious or critical axe violations on main routes', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'axe scan runs once on desktop');
    await page.goto('/');
    await page.evaluate(() => (window as unknown as { __somniaSeedDemo: () => Promise<unknown> }).__somniaSeedDemo());
    await expect(page).toHaveURL(/\/today$/);

    // Dismiss the one-time page tours so the scans cover the pages themselves.
    await page.goto('/planner');
    await page.getByRole('button', { name: 'Skip' }).click();
    await page.goto('/rhythm');
    await page.getByRole('button', { name: 'Skip' }).click();

    const routes = ['/today', '/planner', '/plan', '/rhythm', '/rhythm/consistency', '/rhythm/patterns', '/rhythm/reports', '/you'];
    for (const route of routes) {
      await page.goto(route);
      await page.waitForTimeout(300);
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(
        blocking.map((v) => `${v.id} (${v.impact}): ${v.help} [${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}]`),
        `serious/critical axe violations on ${route}`,
      ).toEqual([]);
    }
  });
});

import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

test.describe('Foundry Cloud & Meadow Browser Acceptance', () => {
  test('landing page renders all 9 sections and has zero horizontal overflow across 360px, tablet, and desktop', async ({
    page,
  }) => {
    const viewports = [
      { name: 'mobile-360', width: 360, height: 780 },
      { name: 'tablet-768', width: 768, height: 1024 },
      { name: 'desktop-1280', width: 1280, height: 800 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/');

      await expect(page.getByText('Report Smarter. Match Faster.')).toBeVisible();
      await expect(page.getByText('Campus Collection Points')).toBeVisible();
      await expect(page.getByText('Recovery Built for Real Campuses')).toBeVisible();
      await expect(page.getByText('Items Waiting to Return Home')).toBeVisible();
      await expect(page.getByText('Private verification clue')).toBeVisible();
      await expect(page.getByText('Privacy-First Verification')).toBeVisible();
      await expect(page.getByText("Custody That's Clear")).toBeVisible();
      await expect(page.getByText('Demo Mode Info')).toBeVisible();

      const overflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth;
      });
      expect(overflow, `Horizontal overflow detected at ${vp.name}`).toBe(false);
    }
  });

  test('supports prefers-reduced-motion cleanly', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.getByText('Report Smarter. Match Faster.')).toBeVisible();
  });

  test('guided demo takes a first-time visitor from the landing page to match evidence', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.getByRole('link', { name: 'Try the demo', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Recover the missing headphones' })).toBeVisible();
    await page.getByRole('button', { name: 'Start sample report' }).click();

    await expect(page.getByRole('heading', { name: 'Report Lost or Found Item' })).toBeVisible();
    await expect(page.getByLabel(/Item title/i)).toHaveValue('Black wireless headphones');
    await page.getByRole('button', { name: /Next: Location & Time/i }).click();
    await page.getByRole('button', { name: /Next: Photos & Clue/i }).click();
    await page.getByRole('button', { name: /Next: Review/i }).click();
    await page.getByRole('button', { name: /Submit Report/i }).click();

    await expect(page).toHaveURL(/\/matches\//);
    await expect(page.getByText(/overlapping item descriptions/i)).toBeVisible();
    await page.getByRole('link', { name: 'Demo guide', exact: true }).click();
    await page.getByRole('button', { name: 'Open staff desk as Sam' }).click();
    await expect(page).toHaveURL(/\/staff$/);
    await expect(page.getByRole('button', { name: /Custody & Handover/i })).toBeVisible();
  });

  test('full live API browser happy path: Student A lost -> Student B found -> Staff custody & publish -> Student A claim -> Staff request info -> Student A answer -> Staff approve -> 6-digit code -> handover closes both reports, plus rejection path', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/auth');

    // 1. Student A (Alice) creates lost report
    await page.getByRole('button', { name: /Alice \(Student · Lost Item\)/i }).click();
    await expect(page).toHaveURL(/\/board$/);
    await expect(page.getByTestId('connection-mode-badge')).toContainText('Connected API');

    // Check 360px overflow on /board
    await page.setViewportSize({ width: 360, height: 780 });
    const boardOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(boardOverflow).toBe(false);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/report/new');
    await page.getByLabel(/Item title/i).fill('Cobalt mechanical keyboard');
    await page.getByLabel(/Safe public description/i).fill('Compact 65 percent mechanical keyboard in grey sleeve.');
    await page.getByRole('button', { name: /Next: Location & Time/i }).click();
    await page.getByRole('button', { name: /Next: Photos & Clue/i }).click();
    await page.getByLabel(/Private distinguishing clue/i).fill('Yellow duck keycap on Esc key');
    await page.getByRole('button', { name: /Next: Review/i }).click();
    await page.getByRole('button', { name: /Submit Report/i }).click();
    await expect(page).toHaveURL(/\/matches\//);
    await expect(page.getByRole('heading', { name: 'No Strong Match Candidates Yet' })).toBeVisible();

    // 2. Student B (Bob) creates matching found report
    await page.goto('/auth');
    await page.getByRole('button', { name: /Bob \(Student · Finder\)/i }).click();
    await expect(page).toHaveURL(/\/board$/);
    await page.goto('/report/new');
    await page.getByRole('button', { name: /I found an item/i }).click();
    await page.getByLabel(/Item title/i).fill('Cobalt mechanical keyboard');
    await page.getByLabel(/Safe public description/i).fill('Compact 65 percent mechanical keyboard found in grey sleeve.');
    await page.getByRole('button', { name: /Next: Location & Time/i }).click();
    await page.getByRole('button', { name: /Next: Photos & Clue/i }).click();
    await page.getByRole('button', { name: /Next: Review/i }).click();
    await page.getByRole('button', { name: /Submit Report/i }).click();
    await expect(page).toHaveURL(/\/reports$/);
    await expect(page.getByRole('heading', { name: 'Cobalt mechanical keyboard' })).toBeVisible();

    // 3. Staff Sam records physical custody and approves/publishes listing
    await page.goto('/auth');
    await page.getByRole('button', { name: /Sam \(Campus Staff\)/i }).click();
    await page.goto('/staff');
    await page.getByRole('button', { name: /Custody & Handover/i }).click();
    const custodySelect = page.getByLabel(/Found report/i);
    const keyboardOption = await custodySelect.locator('option', { hasText: 'Cobalt mechanical keyboard' }).getAttribute('value');
    expect(keyboardOption).toBeTruthy();
    await custodySelect.selectOption(keyboardOption!);
    await page.getByLabel(/Private shelf \/ locker note/i).fill('Locker K-07');
    await page.getByRole('button', { name: /Append Custody Event/i }).click();
    await expect(page.getByText(/Custody event "received" recorded/i)).toBeVisible();

    await page.getByRole('button', { name: /Listings & Flags/i }).click();
    const modRow = page
      .locator('div')
      .filter({ hasText: 'Cobalt mechanical keyboard' })
      .filter({ has: page.getByRole('button', { name: /^Publish$/i }) })
      .last();
    await modRow.getByRole('button', { name: /^Publish$/i }).click();
    await expect(page.getByText(/Listing updated to published/i)).toBeVisible();

    // 4. Student A (Alice) inspects matches and submits private claim
    await page.goto('/auth');
    await page.getByRole('button', { name: /Alice \(Student · Lost Item\)/i }).click();
    await page.goto('/reports');
    const aliceLostCard = page.getByRole('article').filter({ hasText: 'Cobalt mechanical keyboard' });
    await aliceLostCard.getByRole('link', { name: /Inspect Matches/i }).click();
    await expect(page).toHaveURL(/\/matches\//);
    await expect(page.getByRole('heading', { name: 'Cobalt mechanical keyboard' })).toBeVisible();
    await page.getByRole('button', { name: /Submit Private Claim/i }).first().click();
    await page.getByLabel(/Non-public identifying proof/i).fill('Yellow duck keycap on Esc key');
    await page.getByRole('button', { name: /^Submit Claim$/i }).click();

    await expect(page).toHaveURL(/\/claims$/);
    await expect(page.getByRole('heading', { name: 'Cobalt mechanical keyboard' })).toBeVisible();

    // 5. Staff Sam starts review and requests additional information
    await page.goto('/auth');
    await page.getByRole('button', { name: /Sam \(Campus Staff\)/i }).click();
    await page.goto('/staff');
    const claimCard = page.getByRole('article').filter({ hasText: 'Found: Cobalt mechanical keyboard' });
    await expect(claimCard).toBeVisible();
    await claimCard.getByRole('button', { name: /Start Review/i }).click();
    await expect(page.getByText(/Claim moved to under_review/i)).toBeVisible();

    await claimCard
      .getByLabel(/Safe message to claimant for Cobalt mechanical keyboard/i)
      .fill('What colour is the braided cable inside the sleeve?');
    await claimCard.getByRole('button', { name: /Request Info/i }).click();
    await expect(page.getByText(/Claim updated \(request_information\)/i)).toBeVisible();

    // 6. Student A (Alice) answers the information request
    await page.goto('/auth');
    await page.getByRole('button', { name: /Alice \(Student · Lost Item\)/i }).click();
    await page.goto('/claims');
    const aliceClaimCard = page.getByRole('article').filter({ hasText: 'Cobalt mechanical keyboard' });
    await expect(aliceClaimCard.getByText(/What colour is the braided cable inside the sleeve\?/i)).toBeVisible();
    await aliceClaimCard
      .getByLabel(/Additional private evidence for Cobalt mechanical keyboard/i)
      .fill('Coiled mint green USB-C braided cable.');
    await aliceClaimCard.getByRole('button', { name: /Send Proof/i }).click();
    await expect(aliceClaimCard.getByText('under review')).toBeVisible();

    // 7. Staff Sam approves & reserves (immediately ready_for_collection since custody is logged)
    await page.goto('/auth');
    await page.getByRole('button', { name: /Sam \(Campus Staff\)/i }).click();
    await page.goto('/staff');
    const reviewCard = page.getByRole('article').filter({ hasText: 'Found: Cobalt mechanical keyboard' });
    await reviewCard.getByRole('button', { name: /Approve & Reserve/i }).click();
    await expect(page.getByText(/Claim updated \(approve\)/i)).toBeVisible();

    // 8. Student A (Alice) issues 6-digit pickup code
    await page.goto('/auth');
    await page.getByRole('button', { name: /Alice \(Student · Lost Item\)/i }).click();
    await page.goto('/claims');
    const readyCard = page.getByRole('article').filter({ hasText: 'Cobalt mechanical keyboard' });
    await readyCard.getByRole('button', { name: /Issue 6-Digit Code/i }).click();
    const codeText = (await readyCard.getByTestId('issued-collection-code').textContent())?.trim() ?? '';
    expect(codeText).toMatch(/^\d{6}$/);

    // 9. Staff Sam verifies 6-digit code & completes atomic handover
    await page.goto('/auth');
    await page.getByRole('button', { name: /Sam \(Campus Staff\)/i }).click();
    await page.goto('/staff');
    await page.getByLabel(/Enter 6-digit pickup code for Cobalt mechanical keyboard/i).fill(codeText);
    await page
      .getByRole('article')
      .filter({ hasText: 'Found: Cobalt mechanical keyboard' })
      .getByRole('button', { name: /Verify & Complete Handover/i })
      .click();
    await expect(page.getByText(/Atomic Handover Receipt:/i)).toBeVisible();

    // 10. Verify both Student A lost report and Student B found report are closed ('returned')
    await page.goto('/auth');
    await page.getByRole('button', { name: /Alice \(Student · Lost Item\)/i }).click();
    await page.goto('/reports');
    await expect(
      page.getByRole('article').filter({ hasText: 'Cobalt mechanical keyboard' }).getByText('State: returned'),
    ).toBeVisible();

    await page.goto('/auth');
    await page.getByRole('button', { name: /Bob \(Student · Finder\)/i }).click();
    await page.goto('/reports');
    await expect(
      page.getByRole('article').filter({ hasText: 'Cobalt mechanical keyboard' }).getByText('State: returned'),
    ).toBeVisible();

    // 11. Rejection path: Alice creates a lost report, claims seeded power bank, Staff Sam rejects
    await page.goto('/auth');
    await page.getByRole('button', { name: /Alice \(Student · Lost Item\)/i }).click();
    await page.goto('/report/new');
    await page.getByLabel(/Item title/i).fill('Misplaced portable charger');
    await page.getByLabel(/Safe public description/i).fill('Small battery pack misplaced near study tables.');
    await page.getByRole('button', { name: /Next: Location & Time/i }).click();
    await page.getByRole('button', { name: /Next: Photos & Clue/i }).click();
    await page.getByRole('button', { name: /Next: Review/i }).click();
    await page.getByRole('button', { name: /Submit Report/i }).click();
    await expect(page).toHaveURL(/\/matches\//);

    await page.goto('/board');
    await page.getByRole('article').filter({ hasText: 'Charcoal USB-C power bank' }).getByRole('button', { name: 'View Item' }).click();
    await page.getByRole('button', { name: /Claim This Found Item/i }).click();
    await page.getByLabel(/Private distinguishing proof/i).fill('Random guess serial');
    await page.getByRole('button', { name: /^Submit Claim$/i }).click();
    await expect(page).toHaveURL(/\/claims$/);

    await page.goto('/auth');
    await page.getByRole('button', { name: /Sam \(Campus Staff\)/i }).click();
    await page.goto('/staff');
    const pbClaimCard = page.getByRole('article').filter({ hasText: 'Found: Charcoal USB-C power bank' });
    await pbClaimCard.getByRole('button', { name: /Start Review/i }).click();
    await expect(page.getByText(/Claim moved to under_review/i)).toBeVisible();
    await pbClaimCard.getByRole('button', { name: /Reject Claim/i }).click();
    await expect(page.getByText(/Claim updated \(reject\)/i)).toBeVisible();

    await page.goto('/auth');
    await page.getByRole('button', { name: /Alice \(Student · Lost Item\)/i }).click();
    await page.goto('/claims');
    await expect(
      page.getByRole('article').filter({ hasText: 'Charcoal USB-C power bank' }).getByText('rejected'),
    ).toBeVisible();
  });

  test('built web bundle contains no server secrets', () => {
    const assetsDir = path.resolve(__dirname, '../../apps/web/dist/assets');
    const files = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.js'));
    expect(files.length).toBeGreaterThan(0);

    const forbidden = ['SUPABASE_SERVICE_ROLE', 'AI_API_KEY', 'DATABASE_URL', 'EMAIL_API_KEY'];
    for (const file of files) {
      const content = fs.readFileSync(path.join(assetsDir, file), 'utf-8');
      for (const secret of forbidden) {
        expect(content.includes(secret), `Secret identifier ${secret} leaked into ${file}`).toBe(false);
      }
    }
  });
});

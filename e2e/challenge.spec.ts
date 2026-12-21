import {checkScreen, expect, test} from './helpers';

test('sign-up challenge: answer by tapping and see the result', async ({page}, testInfo) => {
  await page.goto('/challenge');
  await page.getByRole('radio', {name: 'Tap it', exact: true}).click();
  await checkScreen(page, testInfo, '01-start');
  await page.getByRole('button', {name: 'Start the challenge'}).click();
  await expect(page.getByRole('button', {name: 'C', exact: true})).toBeVisible();
  await checkScreen(page, testInfo, '02-question');
  // Tap answers until the results show (right or wrong doesn't matter here).
  const again = page.getByRole('button', {name: /^(Try again|Play again)$/});
  for (let i = 0; i < 40 && !(await again.isVisible()); i++) {
    const c = page.getByRole('button', {name: 'C', exact: true});
    if (await c.isEnabled().catch(() => false)) await c.click().catch(() => {});
    await page.waitForTimeout(300);
  }
  await expect(again).toBeVisible();
  await checkScreen(page, testInfo, '03-result');
});

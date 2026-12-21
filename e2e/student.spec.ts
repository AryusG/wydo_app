import {checkScreen, expect, openApp, tapCard, test, toStudentView} from './helpers';
import type {Page} from '@playwright/test';

const primary = (page: Page, name: string | RegExp) => page.getByRole('button', {name, exact: typeof name === 'string'});

/** The example student starts before onboarding; walks through it. */
async function onboard(page: Page, testInfo: Parameters<typeof checkScreen>[1], mode: 'try' | 'steps') {
  await toStudentView(page);
  await checkScreen(page, testInfo, '01-hello');
  await primary(page, "Let's begin").click();
  await page.getByRole('radio', {name: 'Colour', exact: true}).click();
  await checkScreen(page, testInfo, '02-character');
  await page.getByRole('radio', {name: 'Hair', exact: true}).click();
  await primary(page, "That's me").click();
  const skip = primary(page, 'Skip video (preview only)');
  if (await skip.isVisible()) await skip.click();
  await checkScreen(page, testInfo, '03-welcome-video');
  await primary(page, 'Continue').click();
  await checkScreen(page, testInfo, '04-youre-in');
  await primary(page, mode === 'try' ? 'Try the final level' : 'Learn step by step').click();
}

test.beforeEach(async ({page}) => openApp(page));

test('onboarding, then try the final level and the guide interview', async ({page}, testInfo) => {
  await onboard(page, testInfo, 'try');
  await expect(primary(page, "I've had a go")).toBeVisible();
  await checkScreen(page, testInfo, '05-try');
  await primary(page, "I've had a go").click();
  await checkScreen(page, testInfo, '06-interview');
  // The guide asks about each part; answer "Hard" until the plan shows.
  const plan = page.getByRole('button', {name: /^(Start with|Back home)/});
  for (let i = 0; i < 12 && !(await plan.isVisible()); i++) {
    await primary(page, 'Hard').click();
    await page.waitForTimeout(400);
  }
  await checkScreen(page, testInfo, '07-plan');
  await plan.click();
  await checkScreen(page, testInfo, '08-after-interview');
});

test('learn step by step: today, map, a lesson, every tab', async ({page}, testInfo) => {
  await onboard(page, testInfo, 'steps');
  await expect(primary(page, /^Try the final level/)).toBeVisible();
  await checkScreen(page, testInfo, '05-today');

  await page.getByRole('button', {name: /^(Show map|See everything you'll learn)$/}).first().click();
  await checkScreen(page, testInfo, '06-map');
  await tapCard(page.getByRole('button', {name: /^See /}).first());
  await checkScreen(page, testInfo, '07-map-preview');
  await primary(page, /^(Start the lesson|Do it again)$/).click();
  await checkScreen(page, testInfo, '08-lesson');
  await page.getByRole('button', {name: 'Close'}).or(page.getByRole('button', {name: 'Back'})).first().click();

  for (const tab of ['Classroom', 'Calendar', 'Community', 'Notifications']) {
    const button = page.getByRole('tab', {name: tab}).or(page.getByRole('button', {name: new RegExp(`^${tab}`)})).filter({visible: true}).first();
    if (await button.count()) {
      await button.click();
      await checkScreen(page, testInfo, `09-tab-${tab.toLowerCase()}`);
    }
  }
});

import {expect, test as base, type Locator, type Page, type TestInfo} from '@playwright/test';

/**
 * Every test gets a page that records crashes and console errors.
 * The test fails at the end if any happened.
 */
export const test = base.extend<{errors: string[]}>({
  errors: [async ({page}, provide) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(`Crash: ${e.message}`));
    page.on('console', m => {
      if (m.type() === 'error') errors.push(`Console error: ${m.text()}`);
    });
    await provide(errors);
    expect(errors, 'The page crashed or logged errors').toEqual([]);
  }, {auto: true}],
});
export {expect};

export const isPhone = (testInfo: TestInfo) => testInfo.project.name === 'phone';

/** Opens the app fresh (demo data starts from the seed in each test). */
export async function openApp(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('radio', {name: /^Admin/})).toBeVisible();
}

/** Goes to an admin tab, through the menu on small screens. */
export async function adminTab(page: Page, name: 'Dashboard' | 'Learning Map' | 'Students' | 'Community') {
  const tab = page.getByRole('button', {name, exact: true});
  if (!(await tab.isVisible())) {
    await page.getByRole('button', {name: 'Open navigation'}).click();
  }
  await page.getByRole('button', {name, exact: true}).or(page.getByRole('link', {name, exact: true})).or(page.getByRole('menuitem', {name, exact: true})).filter({visible: true}).first().click();
}

export async function toStudentView(page: Page) {
  await page.getByRole('radio', {name: /^Student/}).click();
}

/**
 * Checks the screen fits: nothing makes the page scroll sideways, and no
 * button or field sits past the right edge where it can't be reached.
 * Then saves a screenshot for a person to look over.
 */
export async function checkScreen(page: Page, testInfo: TestInfo, name: string) {
  await page.waitForTimeout(350); // let entry animations settle
  const {problems, notes} = await page.evaluate(() => {
    const out: string[] = [];
    const notes: string[] = [];
    const vw = document.documentElement.clientWidth;
    const sw = document.documentElement.scrollWidth;
    if (sw > vw + 1) out.push(`The page scrolls sideways: ${sw}px wide on a ${vw}px screen`);
    const name = (el: Element) =>
      (el.getAttribute('aria-label') || (el as HTMLElement).innerText || el.className.toString().split(' ')[0] || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
    // Maps and charts pan on purpose; rows marked data-scroll-x scroll sideways on purpose.
    const isPannable = (el: Element) => el.closest('[role="application"], [data-scroll-x]') != null;
    const inScroller = (el: Element) => {
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        if (/(auto|scroll)/.test(getComputedStyle(p).overflowX) && p.scrollWidth > p.clientWidth + 1) return true;
      }
      return false;
    };
    // Areas inside the app (not the whole page) that scroll sideways.
    for (const el of document.querySelectorAll('body *')) {
      const s = getComputedStyle(el);
      if (!/(auto|scroll)/.test(s.overflowX) || isPannable(el)) continue;
      const extra = el.scrollWidth - el.clientWidth;
      if (extra > 1 && el.clientWidth > 0) notes.push(`"${name(el)}" scrolls sideways by ${extra}px (some of it is hidden until you swipe)`);
    }
    // Buttons and fields that are past the screen edge or cut off.
    const controls = document.querySelectorAll('button, a[href], input, select, textarea, [role="tab"], [role="radio"]');
    for (const el of controls) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || isPannable(el) || inScroller(el)) continue;
      // Closed drawers sit off screen on purpose, hidden from people and screen readers.
      if (el.closest('[inert], [aria-hidden="true"]') || !(el as HTMLElement).checkVisibility({visibilityProperty: true})) continue;
      // Wholly off screen means parked (a closed drawer); partly off means cut off.
      if (r.left >= vw || r.right <= 0) continue;
      if (r.right > vw + 1 || r.left < -1) out.push(`"${name(el)}" is off the edge of the screen (${Math.round(r.left)} to ${Math.round(r.right)}px on a ${vw}px screen)`);
    }
    return {problems: [...new Set(out)], notes: [...new Set(notes)]};
  });
  const flow = testInfo.title.split(':')[0].trim().replace(/\W+/g, '-');
  const path = `e2e-screens/${testInfo.project.name}/${flow}--${name}.png`;
  // The app scrolls inside its own frame, so a normal full-page shot only shows
  // the top. Grow the window to fit the longest scrolling area, then put it back.
  const size = page.viewportSize()!;
  const extra = await page.evaluate(() => {
    let most = 0;
    for (const el of document.querySelectorAll('body, body *')) {
      const s = getComputedStyle(el);
      if (el !== document.body && !/(auto|scroll)/.test(s.overflowY)) continue;
      if (el.clientWidth < window.innerWidth / 2) continue;
      most = Math.max(most, el.scrollHeight - el.clientHeight);
    }
    return most;
  });
  if (extra > 0) {
    await page.setViewportSize({width: size.width, height: Math.min(size.height + extra, 8000)});
    await page.waitForTimeout(150);
  }
  await page.screenshot({path, fullPage: true});
  if (extra > 0) await page.setViewportSize(size);
  await testInfo.attach(name, {path, contentType: 'image/png'});
  for (const note of notes) testInfo.annotations.push({type: 'layout note', description: `${name}: ${note}`});
  expect.soft(problems, `Layout problems on "${name}"`).toEqual([]);
}

/**
 * Clicks a card. Cards put their text over a full-size button, so a person's
 * tap lands fine but Playwright's "is it covered?" check refuses. This taps
 * the middle of the card like a finger would.
 */
export async function tapCard(locator: Locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.locator('..').boundingBox();
  if (!box) throw new Error('Card is not on screen');
  await locator.page().mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

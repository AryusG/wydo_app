import {adminTab, checkScreen, expect, isPhone, openApp, tapCard, test} from './helpers';

test.beforeEach(async ({page}) => openApp(page));

test('dashboard: overview, charts and date range', async ({page}, testInfo) => {
  await expect(page.getByRole('button', {name: /^Members:/})).toBeVisible();
  await checkScreen(page, testInfo, '01-dashboard');
  for (const chart of ['Conversion', 'Free trials', 'Members']) {
    await page.getByRole('radio', {name: chart, exact: true}).click();
    await expect(page.getByRole('radio', {name: chart, exact: true})).toBeChecked();
  }
  await tapCard(page.getByRole('button', {name: /^MRR:/}));
  await checkScreen(page, testInfo, '02-dashboard-mrr');
});

test('learning map: courses, zoom, open a node', async ({page}, testInfo) => {
  await adminTab(page, 'Learning Map');
  await expect(page.getByLabel(/^Learning map\. Drag to move around/)).toBeVisible();
  await checkScreen(page, testInfo, '01-map');
  await page.getByRole('button', {name: 'Zoom in'}).click();
  await page.getByRole('button', {name: 'Zoom out'}).click();
  await page.getByRole('button', {name: 'Fit the whole map'}).click();
  const node = page.getByRole('button', {name: /^Open (?!navigation)/}).first();
  const nodeName = (await node.getAttribute('aria-label'))!.replace(/^Open /, '');
  await node.click();
  await expect(page.getByText(nodeName).last()).toBeVisible();
  await checkScreen(page, testInfo, '02-map-node-preview');
  await page.getByRole('button', {name: 'Edit', exact: true}).click();
  await expect(page.getByRole('textbox', {name: 'Name'})).toBeVisible();
  await checkScreen(page, testInfo, '03-map-node-edit');
  await page.getByRole('button', {name: 'Done'}).click();
  await page.getByRole('button', {name: /^Second course/}).click();
  await checkScreen(page, testInfo, '04-map-second-course');
  await page.getByRole('radio', {name: 'Courses', exact: true}).click();
  await checkScreen(page, testInfo, '05-courses');
  await tapCard(page.getByRole('button', {name: 'Open Second course'}));
  await expect(page.getByRole('heading', {name: 'Second course'})).toBeVisible();
  await checkScreen(page, testInfo, '06-course-lessons');
});

test('students: list, profile tabs, access', async ({page}, testInfo) => {
  await adminTab(page, 'Students');
  await expect(page.getByRole('button', {name: 'Add student'})).toBeVisible();
  await checkScreen(page, testInfo, '01-students');
  await page.getByRole('button', {name: 'Profile'}).nth(1).click();
  for (const tab of ['Access', 'Progress', 'Billing', 'Contact']) {
    await page.getByRole('dialog').getByRole('button', {name: tab, exact: true}).click();
    await checkScreen(page, testInfo, `02-profile-${tab.toLowerCase()}`);
  }
  await page.getByRole('button', {name: 'Close'}).click();
  await page.getByRole('button', {name: 'Access', exact: true}).first().click();
  await checkScreen(page, testInfo, '03-cohort-access');
});

test('students: preview as a student and come back', async ({page}, testInfo) => {
  await adminTab(page, 'Students');
  await page.getByRole('button', {name: 'Preview', exact: true}).nth(1).click();
  await expect(page.getByRole('radio', {name: /^Student/})).toBeChecked();
  await checkScreen(page, testInfo, '01-preview-student');
  await page.getByRole('radio', {name: /^Admin/}).click();
  await expect(page.getByRole('radio', {name: /^Admin/})).toBeChecked();
});

test('sales: every section, and add a student start to finish', async ({page}, testInfo) => {
  await adminTab(page, 'Students');
  await page.getByRole('radio', {name: 'Sales', exact: true}).click();
  await checkScreen(page, testInfo, '01-add-student');

  // Add a student over the four steps.
  await page.getByRole('textbox', {name: "Student's name"}).fill('Test Student');
  await page.getByRole('textbox', {name: "Student's email"}).fill('test.student@example.com');
  await page.getByRole('button', {name: 'Next', exact: true}).click();
  await checkScreen(page, testInfo, '02-add-student-parent');
  await page.getByRole('button', {name: 'Next', exact: true}).click();
  await page.getByText('12-week challenge', {exact: true}).click();
  await checkScreen(page, testInfo, '03-add-student-plan');
  await page.getByRole('button', {name: 'Next', exact: true}).click();
  await page.getByText('Email an invite', {exact: true}).click();
  await checkScreen(page, testInfo, '04-add-student-pay');
  await page.getByRole('button', {name: 'Send invite'}).click();
  await expect(page.getByText('Test Student').first()).toBeVisible();
  await checkScreen(page, testInfo, '05-add-student-sent');

  for (const section of ['Plans', 'Challenge', 'Invite', 'Pricing', 'Affiliates']) {
    if (isPhone(testInfo) || testInfo.project.name === 'tablet') {
      await page.getByRole('combobox', {name: 'Sales section'}).click();
      await page.getByRole('option', {name: section, exact: true}).click();
    } else {
      await page.getByRole('button', {name: section, exact: true}).or(page.getByRole('option', {name: section, exact: true})).first().click();
    }
    await checkScreen(page, testInfo, `06-sales-${section.toLowerCase()}`);
  }
});

test('community: post, reply, spaces, calendar', async ({page}, testInfo) => {
  await adminTab(page, 'Community');
  await checkScreen(page, testInfo, '01-feed');
  await tapCard(page.getByRole('button', {name: 'Write something'}));
  await page.getByRole('textbox', {name: 'Post'}).fill('Hello from the screen test');
  await page.getByRole('button', {name: 'Post', exact: true}).click();
  await expect(page.getByText('Hello from the screen test')).toBeVisible();
  await checkScreen(page, testInfo, '02-feed-after-post');
  await page.getByRole('button', {name: /^(Reply|\d+ repl)/}).first().click();
  await page.getByRole('textbox', {name: 'Your reply'}).fill('A reply');
  await page.getByRole('button', {name: 'Reply', exact: true}).click();
  await expect(page.getByText('A reply')).toBeVisible();
  await checkScreen(page, testInfo, '03-post-thread');
  await page.getByRole('button', {name: /^# /}).click();
  await page.getByRole('button', {name: 'New space'}).click();
  await page.getByRole('textbox', {name: 'Name'}).fill('Practice wins');
  await checkScreen(page, testInfo, '04-new-space');
  await page.getByRole('button', {name: 'Create space'}).click();
  await expect(page.getByRole('button', {name: 'Practice wins'})).toBeVisible();

  await page.getByRole('radio', {name: 'Calendar', exact: true}).click();
  await checkScreen(page, testInfo, '05-calendar-month');
  await page.getByRole('button', {name: 'Add call', exact: true}).click();
  await expect(page.getByRole('textbox', {name: 'Title'})).toBeVisible();
  await checkScreen(page, testInfo, '06-calendar-add-call');
  await page.getByRole('button', {name: 'Done'}).click();
  await page.getByRole('radio', {name: 'List', exact: true}).click();
  await checkScreen(page, testInfo, '07-calendar-list');
});

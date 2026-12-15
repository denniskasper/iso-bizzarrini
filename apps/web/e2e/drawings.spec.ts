import { expect, test, type Page } from '@playwright/test';
import { openADrawingOfYourOwn, openFirstDrawing, openGrifo } from './support/archive.js';
import { MEMBER_PASSWORD, PRACTICE, signIn } from './support/gate.js';

/**
 * The browser seam, and deliberately thin: everything a request and a response can prove is
 * proved at the API seam instead. What is here is what only a real browser can show —
 * that the drawing actually renders, that a signed-out browser gets told why it cannot see one
 * rather than a broken picture, and that being sent to the gate does not lose where you were
 * going. Reading the drawing itself is `viewer.spec.ts`.
 */
test.describe('opening a drawing', () => {
  test('a signed-in member sees the scan itself, drawn on the page', async ({ page }) => {
    await signIn(page);
    await openGrifo(page);

    const plates = page.getByTestId('tavola-plate');
    await expect(plates).toHaveCount(3);

    await plates.first().click();

    const drawing = page.getByRole('img', { name: /Tavola 2/ });
    await expect(drawing).toBeVisible();

    // Rendered, not merely requested: a 404 image is "visible" too.
    await expect
      .poll(() => drawing.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0);
  });

  test('shows the factory’s own header beside the drawing, as printed', async ({ page }) => {
    await openFirstDrawing(page);

    const provenance = page.getByRole('region', { name: 'On the sheet' });
    await expect(provenance).toContainText('Sezione');
    await expect(provenance).toContainText('260');
    await expect(provenance).toContainText('Sottogruppo');
  });

  // The whole archive is behind the gate, not only the images: a stranger does not get to read
  // a Tavola's number, its names or the factory's Sezione either. What a Visitor is shown is which
  // cars are covered and how many drawings each has (ADR 0019), and nothing to open.
  test('shows a signed-out browser nothing beyond the Samples and the Model counts', async ({
    page,
  }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'The archive is members-only.' })).toBeVisible();
    await expect(page.getByTestId('visitor-model-row').first()).toBeVisible();
    await expect(page.getByTestId('model-row')).toHaveCount(0);
    await expect(page.getByTestId('tavola-plate')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Iso Grifo' })).toHaveCount(0);
    await expect(page.getByText('Impianto frenante anteriore')).toHaveCount(0);
  });

  test('a Tavola nobody has scanned says so, and is not mistaken for one that is hidden', async ({
    page,
  }) => {
    await signIn(page);
    await openGrifo(page);

    await expect(
      page.getByTestId('tavola-plate').filter({ hasText: 'Not scanned yet' }),
    ).toHaveCount(1);
  });
});

test.describe('a link into the archive', () => {
  // Story 53. A member sends another member a link to a drawing; opening it signed out must
  // not cost them the thing they were sent.
  test('survives the sign-in screen and lands where it was pointing', async ({ page }) => {
    await openFirstDrawing(page);
    // **A Position and not merely a drawing.** What one member sends another is the number they
    // are looking at (story 52), so what has to survive the gate is the whole address — the
    // search as well as the path, which is a thing the router's own encoding can quietly break.
    await page.locator('[data-testid="sheet-line"][data-position="3"]').click();
    await expect(page.getByTestId('selected-position')).toHaveText('3');

    const sent = new URL(page.url());
    const address = `${sent.pathname}${sent.search}`;

    // Now arrive at that address the way the member who was sent it does: signed out.
    await page.context().clearCookies();
    await page.goto(address);
    await expect(page.getByRole('heading', { name: 'The archive is members-only.' })).toBeVisible();

    await page.getByRole('main').getByRole('link', { name: 'Sign in' }).click();
    await page.getByLabel('E-mail address').fill(PRACTICE.administrator);
    await page.getByLabel('Password').fill(MEMBER_PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();

    await expect
      .poll(() => {
        const at = new URL(page.url());
        return `${at.pathname}${at.search}`;
      })
      .toBe(address);
    await expect(page.getByRole('img', { name: /Tavola 2/ })).toBeVisible();
    await expect(page.getByTestId('selected-position')).toHaveText('3');
  });
});

/** Where something is on the page, which it has to be on to be measured. */
async function boxOf(page: Page, testId: string) {
  const found = await page.getByTestId(testId).boundingBox();
  expect(found).not.toBeNull();
  return found!;
}

test('the drawing and its facing page are whole on the screen as the page opens', async ({
  page,
}) => {
  test.skip(
    test.info().project.name !== 'chromium',
    'Only a wide screen puts the parts beside it.',
  );
  await page.setViewportSize({ width: 1600, height: 900 });
  await openFirstDrawing(page);

  const stage = await page.getByTestId('drawing-stage').boundingBox();
  const facing = await page.getByTestId('part-panel').boundingBox();
  expect(stage).not.toBeNull();
  expect(facing).not.toBeNull();
  // Nothing has been scrolled, and neither needs to be: both end above the foot of the window.
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(stage!.y + stage!.height).toBeLessThanOrEqual(900);
  expect(facing!.y + facing!.height).toBeLessThanOrEqual(900);
  // The drawing has the window: everything the reading does not need, and all of its height
  // but the third the parts under it take.
  expect(stage!.width + facing!.width).toBeGreaterThan(1600 * 0.9);
  expect(stage!.width).toBeGreaterThan(facing!.width * 2);
  expect(stage!.height).toBeGreaterThan(900 * 0.45);
  // And the page is no wider than the window for it.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

test('beside a sheet wider than it is tall, the parts are under the drawing and the reading has the column', async ({
  page,
}) => {
  test.skip(
    test.info().project.name !== 'chromium',
    'Only a wide screen puts the reading beside it.',
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  await openFirstDrawing(page);
  await expect(page.locator('.tavola-spread')).toHaveAttribute('data-columns', '2');
  const box = (testId: string) => boxOf(page, testId);
  const [stage, reading, parts] = [
    await box('drawing-stage'),
    await box('facing-reading'),
    await box('facing-page'),
  ];

  // The parts of the sheet are under the drawing, in its column and as wide as it.
  expect(parts.y).toBeGreaterThanOrEqual(stage.y + stage.height);
  expect(Math.abs(parts.x - stage.x)).toBeLessThan(2);
  expect(Math.abs(parts.width - stage.width)).toBeLessThan(2);
  // What the frame is for comes first in it: the list's head is the top of the frame, and
  // there is a row to read under it before anything is scrolled.
  const head = (await page.locator('.sheet-parts-head').boundingBox())!;
  expect(head.y - parts.y).toBeLessThan(4);
  await expect(page.getByTestId('sheet-parts').getByRole('listitem').first()).toBeInViewport();
  // The drawing is still the larger of the two, by a long way.
  expect(stage.height).toBeGreaterThan(parts.height * 1.5);
  // The reading stands beside them both, from the top of the drawing to the foot of the parts.
  expect(reading.x).toBeGreaterThanOrEqual(stage.x + stage.width);
  expect(Math.abs(reading.y - stage.y)).toBeLessThan(2);
  expect(Math.abs(reading.y + reading.height - (parts.y + parts.height))).toBeLessThan(2);
  // And all three are on the screen before anything is scrolled.
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(parts.y + parts.height).toBeLessThanOrEqual(900);
});

test('on a phone the drawing, the reading and the parts are one column, in that order', async ({
  page,
}) => {
  test.skip(test.info().project.name !== 'mobile', 'Only a phone has no beside.');
  await openFirstDrawing(page);
  const top = async (testId: string) => (await page.getByTestId(testId).boundingBox())!.y;

  expect(await top('facing-reading')).toBeGreaterThan(await top('drawing-stage'));
  expect(await top('facing-page')).toBeGreaterThan(await top('facing-reading'));
  // Nothing has a pane of its own: the page is the one thing that scrolls.
  for (const pane of ['facing-reading', 'facing-page']) {
    expect(
      await page.getByTestId(pane).evaluate((element) => getComputedStyle(element).overflowY),
    ).toBe('visible');
  }
});

test('a sheet taller than it is wide has the reading and the parts in a column each', async ({
  page,
}) => {
  test.skip(
    test.info().project.name !== 'chromium',
    'Only a wide screen puts the parts beside it.',
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  await openADrawingOfYourOwn(page, `columns-${test.info().project.name}`);
  const spread = page.locator('.tavola-spread');
  const box = (testId: string) => boxOf(page, testId);

  // As it was scanned the sheet is wider than tall, and wants the width: the parts are under
  // it, and the one column beside it is the reading's.
  await expect(spread).toHaveAttribute('data-columns', '2');
  expect((await box('facing-page')).x).toBeLessThan((await box('facing-reading')).x);

  // Turned on end it has all it can use once it has the window's height, and the two stand
  // side by side beside it, each as tall as the drawing.
  await page.getByRole('button', { name: 'Turn clockwise' }).click();
  await expect(spread).toHaveAttribute('data-columns', '3');
  const [stage, reading, parts] = [
    await box('drawing-stage'),
    await box('facing-reading'),
    await box('facing-page'),
  ];
  expect(reading.x).toBeGreaterThanOrEqual(stage.x + stage.width);
  expect(parts.x).toBeGreaterThanOrEqual(reading.x + reading.width);
  expect(Math.abs(parts.y - reading.y)).toBeLessThan(2);
  expect(Math.abs(parts.height - reading.height)).toBeLessThan(2);
  expect(Math.abs(parts.height - stage.height)).toBeLessThan(60);
  // Still on the screen whole, and the page no wider than the window.
  expect(parts.y + parts.height).toBeLessThanOrEqual(900);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );

  // A narrower window has no room for three, and goes back to two.
  await page.setViewportSize({ width: 1100, height: 900 });
  await expect(spread).toHaveAttribute('data-columns', '2');
});

test('beside its parts, the drawing stays where it is while the parts are scrolled', async ({
  page,
}) => {
  test.skip(
    test.info().project.name !== 'chromium',
    'Only a wide screen puts the parts beside it.',
  );
  // Short enough that the facing page is longer than its pane and has somewhere to scroll.
  await page.setViewportSize({ width: 1440, height: 520 });
  await signIn(page);
  await page.getByRole('link', { name: /5300 GT Strada/ }).click();
  await page
    .getByTestId('left-to-check')
    .getByRole('link', { name: /Fuel pump/ })
    .click();
  const stage = page.getByTestId('drawing-stage');
  await expect(stage).toBeVisible();

  // The facing page is a pane of its own: a wheel over it moves the parts and nothing else.
  const pane = page.getByTestId('facing-page');
  // Hovering brings the pane onto the screen first, so where things are is taken after it.
  await pane.hover();
  const pageWas = await page.evaluate(() => window.scrollY);
  const before = await stage.boundingBox();
  await page.mouse.wheel(0, 200);
  await expect.poll(() => pane.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(pageWas);
  expect(await stage.boundingBox()).toEqual(before);

  // And a wheel anywhere else moves the page, and leaves the parts where they were.
  const scrolled = await pane.evaluate((element) => element.scrollTop);
  await page.mouse.move(8, 300);
  await page.mouse.wheel(0, -120);
  await expect.poll(() => page.evaluate(() => window.scrollY)).not.toBe(pageWas);
  expect(await pane.evaluate((element) => element.scrollTop)).toBe(scrolled);
});

import { expect, test, type Locator, type Page } from '@playwright/test';
import { openFirstDrawing } from './support/archive.js';

/**
 * **Up to the number, down to the end of the list** (issue #213). A sheet with a lot of parts is a
 * long way to scroll with a cold thumb, so the parts list carries a pair of arrows: one back to
 * the head of the facing page, one to the last row of the sheet's parts.
 *
 * The practice sheet is short, so the window is made shorter than its list instead: what decides
 * whether the arrows are there is the list against what it is seen through, and never the count of
 * parts. On a wide screen that is the list's own frame, under the drawing or in a column beside
 * it, which scrolls by itself, and the arrows are in the head that stays at its top; on a phone
 * it is the window, and each arrow hangs at the edge of it that it goes to.
 */

function up(page: Page) {
  return page.getByRole('button', { name: 'Back to the top of the parts' });
}

function down(page: Page) {
  return page.getByRole('button', { name: 'To the end of the parts' });
}

/** The top and foot of what the list is seen through: its own pane, or the window under the chrome. */
async function seenThrough(page: Page): Promise<{ top: number; bottom: number }> {
  return page.getByTestId('facing-page').evaluate((pane) => {
    if (getComputedStyle(pane).overflowY === 'auto') {
      const box = pane.getBoundingClientRect();
      return { top: box.top, bottom: box.bottom };
    }
    const chrome =
      parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--chrome-height')) ||
      0;
    return { top: chrome, bottom: window.innerHeight };
  });
}

/** Whether the parts have a pane of their own, by the drawing, rather than the page's scroll. */
function besideTheDrawing(page: Page): Promise<boolean> {
  return page
    .getByTestId('facing-page')
    .evaluate((pane) => getComputedStyle(pane).overflowY === 'auto');
}

/**
 * Where a button sits. Beside the drawing, in the head of the list, which is at the top of the
 * parts' pane whatever has been scrolled under it, so it never covers a part's name. Under the
 * drawing, centred on the list and at the edge it goes to of the window — ↑ just under the chrome,
 * ↓ just above the window's foot.
 */
async function expectAtTheEdge(page: Page, button: Locator, edge: 'top' | 'bottom') {
  if (await besideTheDrawing(page)) {
    const box = await button.boundingBox();
    const head = await page.locator('.sheet-parts-head').boundingBox();
    const { top } = await seenThrough(page);
    expect(box && head).toBeTruthy();
    if (!box || !head) {
      return;
    }
    // At the pane's top, or a little under it while the list's own top is still in view.
    expect(head.y - top).toBeGreaterThanOrEqual(0);
    expect(head.y - top).toBeLessThan(32);
    expect(box.y).toBeGreaterThanOrEqual(head.y);
    expect(box.y + box.height).toBeLessThanOrEqual(head.y + head.height);
    expect(box.x + box.width).toBeLessThanOrEqual(head.x + head.width);
    return;
  }

  const box = await button.boundingBox();
  const list = await page.getByTestId('sheet-parts').boundingBox();
  const { top: chrome, bottom: height } = await seenThrough(page);
  expect(box && list).toBeTruthy();
  if (!box || !list) {
    return;
  }
  expect(Math.abs(box.x + box.width / 2 - (list.x + list.width / 2))).toBeLessThan(4);
  // Within a rem and a little of the edge, whatever the chrome or the window measures.
  if (edge === 'top') {
    expect(box.y - chrome).toBeGreaterThanOrEqual(0);
    expect(box.y - chrome).toBeLessThan(32);
  } else {
    expect(height - (box.y + box.height)).toBeGreaterThanOrEqual(0);
    expect(height - (box.y + box.height)).toBeLessThan(32);
  }
}

/** The top of the list just under the top of what it is seen through, where scrolling first meets it. */
async function bringTheListIn(page: Page): Promise<void> {
  await page.getByTestId('sheet-parts').evaluate((list) => {
    const chrome =
      parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--chrome-height')) ||
      0;
    const pane = list.closest<HTMLElement>('.facing-page');
    if (pane && getComputedStyle(pane).overflowY === 'auto') {
      // The facing page under the chrome first, then the list to the top of its own pane.
      const column = pane.closest('.facing-page-column') ?? pane;
      window.scrollBy(0, column.getBoundingClientRect().top - chrome - 8);
      pane.scrollBy(0, list.getBoundingClientRect().top - pane.getBoundingClientRect().top - 8);
      return;
    }
    window.scrollBy(0, list.getBoundingClientRect().top - chrome - 8);
  });
}

/** The same width the project gives, and a window too short to hold the list. */
async function aShortWindow(page: Page): Promise<void> {
  const width = page.viewportSize()?.width ?? 1280;
  await page.setViewportSize({ width, height: 420 });
}

test('a list taller than the window can be jumped down and back up', async ({ page }) => {
  // Shortened once the drawing is open: on a phone the chrome alone fills most of a short window,
  // and the way to the drawing would be under it.
  await openFirstDrawing(page);
  await aShortWindow(page);

  // Down a phone's page, nothing while the list is not on the screen: the arrows never sit over
  // the drawing. In its frame by the drawing the list is on the screen from the start.
  if (!(await besideTheDrawing(page))) {
    await expect(down(page)).toBeHidden();
  }

  await bringTheListIn(page);
  await expect(down(page)).toBeVisible();
  await expectAtTheEdge(page, down(page), 'bottom');
  // The top of the list is in view, so the head of the page is a short scroll away already.
  await expect(up(page)).toBeHidden();

  await down(page).click();
  // The last row of the sheet's parts is on the screen, and there is nowhere further down to go.
  await expect(page.getByTestId('sheet-parts').getByRole('listitem').last()).toBeInViewport();
  await expect(down(page)).toBeHidden();
  // Focus carries on from the last row, so the next Tab goes on down the page, not back up it.
  await expect(
    page.getByTestId('sheet-parts').getByRole('listitem').last().getByRole('button'),
  ).toBeFocused();
  await expect(up(page)).toBeVisible();
  await expectAtTheEdge(page, up(page), 'top');

  await up(page).click();
  // The head of the facing page: the number box, which is scrolled to and not typed into.
  await expect(page.getByTestId('position-jump')).toBeInViewport();
  await expect(page.getByTestId('position-jump')).not.toBeFocused();
  // Focus carries on from where the jump landed: the parts' own pane beside the drawing, and
  // under it the head of the column, so the next Tab is the number box.
  const beside = await besideTheDrawing(page);
  await expect(page.getByTestId(beside ? 'facing-page' : 'part-panel')).toBeFocused();
  await expect(up(page)).toBeHidden();
});

test('a list the window already holds has no arrows', async ({ page }) => {
  const width = page.viewportSize()?.width ?? 1280;
  await page.setViewportSize({ width, height: 2400 });
  await openFirstDrawing(page);

  await page.getByTestId('sheet-parts').scrollIntoViewIfNeeded();
  await expect(page.getByTestId('sheet-parts').getByRole('listitem').last()).toBeInViewport();
  await expect(down(page)).toHaveCount(0);
  await expect(up(page)).toHaveCount(0);
});

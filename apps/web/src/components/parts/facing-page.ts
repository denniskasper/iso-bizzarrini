import { useSyncExternalStore } from 'react';

/**
 * **The facing page scrolls on its own beside the drawing.** Where the text of a sheet stands
 * beside its drawing, it is a pane of its own: a wheel or a finger over it moves the parts, and
 * anywhere else moves the page. Below that width there is no beside and the page is the only thing
 * that scrolls, so everything that measures or moves the list asks here which of the two it is in.
 */
const PANE = '.facing-page';

/** The pane an element scrolls in, or `null` where the window is what scrolls it. */
export function paneOf(element: Element | null): HTMLElement | null {
  const pane = element?.closest<HTMLElement>(PANE) ?? null;
  if (!pane) {
    return null;
  }
  const overflow = getComputedStyle(pane).overflowY;
  return overflow === 'auto' || overflow === 'scroll' ? pane : null;
}

/** The top and foot of what can be seen of whatever scrolls an element. */
export function viewOf(element: Element | null): { top: number; bottom: number } {
  const pane = paneOf(element);
  if (pane) {
    const box = pane.getBoundingClientRect();
    return { top: box.top, bottom: box.bottom };
  }
  const chrome = document.querySelector('[data-chrome]')?.getBoundingClientRect().bottom ?? 0;
  return { top: chrome, bottom: window.innerHeight };
}

/**
 * What a row of the parts can be read through: its view, less the list's own head, which stays at
 * the top of the pane beside the drawing and covers whatever is scrolled under it.
 */
export function clearViewOf(row: Element | null): { top: number; bottom: number } {
  const view = viewOf(row);
  const head = paneOf(row)?.querySelector('.sheet-parts-head');
  if (!head) {
    return view;
  }
  return { top: Math.max(view.top, head.getBoundingClientRect().bottom), bottom: view.bottom };
}

/** Whatever scrolls an element, to scroll or to listen to. */
export function scrollerOf(element: Element | null): HTMLElement | Window {
  return paneOf(element) ?? window;
}

/**
 * **Whether the facing page is two columns beside the drawing, rather than one.** What is at the
 * number being read and the parts of the sheet each get a column of their own, the height of the
 * window, where giving them one costs the drawing nothing it can use.
 *
 * That depends on the sheet. One taller than it is wide is as large as it can be once it has the
 * window's height, and leaves most of a laptop's width empty beside it. One wider than it is tall
 * wants every pixel of width it can have, and gives up a second column only on a screen so wide
 * that it has run out of height first.
 */
const THREE_FOR_A_TALL_SHEET = '(width >= 75rem)';
const THREE_FOR_A_WIDE_SHEET = '(width >= 150rem)';

export function useThreeColumns(scan: { width: number; height: number } | null): boolean {
  const query =
    scan !== null && scan.height > scan.width ? THREE_FOR_A_TALL_SHEET : THREE_FOR_A_WIDE_SHEET;
  return useSyncExternalStore(
    (changed) => {
      const media = matchMedia(query);
      media.addEventListener('change', changed);
      return () => media.removeEventListener('change', changed);
    },
    () => matchMedia(query).matches,
  );
}

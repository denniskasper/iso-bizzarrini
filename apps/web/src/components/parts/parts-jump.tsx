import { ArrowDownToLine, ArrowUpToLine } from 'lucide-react';
import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import { paneOf, viewOf } from '@/components/parts/facing-page';
import { Button } from '@/components/ui/button';

/**
 * **Up to the number, down to the end of the list** (issue #213). A sheet with a lot of parts is
 * a long way to scroll with a cold thumb, and the two places a hand keeps scrolling to are the
 * head of the facing page — the number box and the part being read — and the last row.
 *
 * **Under the drawing**, where the window is what scrolls, each arrow sits at the edge it goes
 * to, centred on the list: ↑ pinned under the chrome, ↓ at the window's foot, so which way a
 * button goes is where it is as well as what it shows. Each is the zoom control's pill, because it
 * is the same kind of thing: an instrument for moving around, not an action on the archive.
 *
 * **Beside the drawing**, where the parts have a pane of their own, the pane has a head that
 * stays at its top, and the arrows are in it: a pill hung over a pane that narrow covers the very
 * name being read. Each keeps its own place in the head, so one arriving never moves the other.
 *
 * Either way they are only there while the list is on the screen and taller than what it is seen
 * through — a sheet that fits has nowhere to jump to — and each only when it would move you.
 *
 * Three pieces rather than one component, because a pin to the top has to begin at the top of
 * the list and a pin to the foot at its foot: `top` goes first in the list, `bottom` last, and
 * `inHead` in the list's own head.
 *
 * Scroll only. The number box is not focused, which would open a phone's keyboard over half of
 * what was just scrolled to. Focus goes where a screen reader and the next Tab should carry on
 * from: the head itself, so the next Tab is the number box, and the last row at the end.
 */
export function usePartsJump(
  /** The head of the facing page, which ↑ goes back to. */
  head: HTMLElement | null,
  /** The sheet's parts, whose end ↓ goes to and whose height decides whether there is a jump. */
  list: RefObject<HTMLElement | null>,
): { top: ReactNode; bottom: ReactNode; inHead: ReactNode } {
  const where = useWhereTheListIs(list);

  const up = where.up && head && (
    <Arrow
      label="Back to the top of the parts"
      pill={!where.pane}
      onClick={() => {
        // Beside the drawing the parts have a pane of their own, and its top is the top.
        const pane = paneOf(list.current);
        if (pane) {
          paneToTheTop(pane);
        } else {
          jumpTo(head, 'start', head);
        }
      }}
    >
      <ArrowUpToLine />
    </Arrow>
  );
  const down = where.down && (
    <Arrow
      label="To the end of the parts"
      pill={!where.pane}
      onClick={() =>
        list.current &&
        jumpTo(list.current, 'end', list.current.querySelector('ul > li:last-child button'))
      }
    >
      <ArrowDownToLine />
    </Arrow>
  );

  return {
    top: <div className="parts-jump parts-jump-top">{!where.pane && up}</div>,
    bottom: <div className="parts-jump parts-jump-bottom">{!where.pane && down}</div>,
    inHead: where.pane && (up || down) && (
      <div className="parts-jump-in-head">
        <div>{up}</div>
        <div>{down}</div>
      </div>
    ),
  };
}

function Arrow({
  label,
  pill,
  onClick,
  children,
}: {
  label: string;
  /** Hung over the list as a pill of its own, rather than set in the list's head. */
  pill: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  const button = (
    <Button variant="ghost" size="icon" aria-label={label} title={label} onClick={onClick}>
      {children}
    </Button>
  );
  return pill ? <div className="instrument-rail">{button}</div> : button;
}

function jumpTo(target: HTMLElement, block: 'start' | 'end', focus: HTMLElement | null) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  target.scrollIntoView({ block, behavior: still ? 'auto' : 'smooth' });
  // The arrow that was pressed is gone once it has arrived, so focus is handed on rather than
  // dropped on the page. The head is not focusable of itself, and is made so only from here.
  if (focus) {
    if (!focus.matches('button, a, input')) {
      focus.tabIndex = -1;
    }
    focus.focus({ preventScroll: true });
  }
}

/** The parts' own pane back at its first row, with focus on the pane to carry on from. */
function paneToTheTop(pane: HTMLElement) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  pane.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
  pane.tabIndex = -1;
  pane.focus({ preventScroll: true });
}

/**
 * Which arrows are there: each only when it would move you, and only where it fits. And whether
 * the list is in a pane of its own, whose head they are then set in.
 */
type Where = { up: boolean; down: boolean; pane: boolean };

const NOWHERE: Where = { up: false, down: false, pane: false };

/** Within a pixel is there: a page scrolled to a fraction never quite lands on a whole one. */
const SLACK = 1;

/**
 * The gap, in rem, a pill keeps from the edge it is pinned to — `--spacing(4)` in `.parts-jump-*`.
 * With the control's own height it is how far the pill reaches in, and an arrow is only shown
 * while the list has that much of itself on the screen, so it never hangs off the list's end
 * over the page's other sections.
 */
const GAP_REM = 1;

/** Where the list sits against the window, kept current as the page scrolls and the list grows. */
function useWhereTheListIs(list: RefObject<HTMLElement | null>): Where {
  const [where, setWhere] = useState<Where>(NOWHERE);

  useEffect(() => {
    const element = list.current;
    if (!element) {
      return;
    }

    let frame = 0;
    const measure = () => {
      frame = 0;
      const root = getComputedStyle(document.documentElement);
      // What the list is seen through: its own pane beside the drawing, the window under it.
      const view = viewOf(element);
      const chrome = view.top;
      const rem = parseFloat(root.fontSize);
      const reach = (GAP_REM + parseFloat(root.getPropertyValue('--spacing-control'))) * rem;
      const viewport = view.bottom;
      const box = element.getBoundingClientRect();
      // A sheet that fits the window has nowhere to jump to.
      const long = box.height > viewport - chrome + SLACK;
      const next: Where = {
        // The list's own top under the chrome, not merely the head's: until it is, the head is a
        // short scroll away and an arrow pinned there would sit over the list's own heading.
        up: long && box.top < chrome - SLACK && box.bottom > chrome + reach,
        down: long && box.bottom > viewport + SLACK && box.top < viewport - reach,
        pane: paneOf(element) !== null,
      };
      setWhere((was) =>
        was.up === next.up && was.down === next.down && was.pane === next.pane ? was : next,
      );
    };
    const soon = () => {
      if (!frame) {
        frame = requestAnimationFrame(measure);
      }
    };

    measure();
    // The pane's own scrolling does not reach the window, and the window's moves the pane.
    const pane = paneOf(element);
    pane?.addEventListener('scroll', soon, { passive: true });
    window.addEventListener('scroll', soon, { passive: true });
    window.addEventListener('resize', soon);
    const observer = new ResizeObserver(soon);
    observer.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      pane?.removeEventListener('scroll', soon);
      window.removeEventListener('scroll', soon);
      window.removeEventListener('resize', soon);
      observer.disconnect();
    };
  }, [list]);

  return where;
}

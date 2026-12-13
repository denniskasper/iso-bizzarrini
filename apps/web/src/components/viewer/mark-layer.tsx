import {
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react';
import type { Mark, MarkPoint, Position } from '@/lib/api';
import { MARK_CARD_ID } from './mark-card';
import { useSheetPaper } from './sheet-paper';
import { fraction } from './viewport';

/**
 * The numbered circles on a drawing — the thing the whole product is a sentence about:
 * *choose your car, open the drawing, click the position, read the part.*
 *
 * **A ring and never a disc.** What a Mark points at is printed underneath it, and a filled dot
 * would cover the very number a member is trying to read. It is the Mark's own ultramarine,
 * chosen for a scan's paper and never the accent (ADR 0020).
 *
 * **Except where the print has nothing to read** (issue #234): an Illegible Mark is a disc with
 * its Position's number typed inside, because the smudge it covers is no help to anyone. The
 * digits come from the Position, so they are always the number the Mark is on.
 * **And on every Mark of a Tavola with Typed numbers** (issue #250), whose factory numbers run
 * sideways to the drawing: the same disc, typed upright, so nobody has to turn their head.
 *
 * **A typed number looks like the print it stands in for.** The disc is the sheet's own paper,
 * read off the scan round the Mark, and the digits are the sheet's own ink, as heavy and as large
 * as the factory's, inside the same ring and under the same wash every other circle wears. A
 * sheet with Typed numbers is the same sheet, and switching them on changes which way up the
 * numbers are and nothing else about how it looks.
 *
 * **The layer knows nothing about zoom.** It positions every circle as a percentage of the
 * drawing, inside the drawing's own coordinate space, so the single transform that pans and
 * magnifies the sheet carries the circles with it — pinned, at every magnification, with no
 * arithmetic per frame and nothing to fall out of step. The two sizes a circle has arrive as
 * CSS variables the viewer keeps: `--mark-ring`, fixed to the sheet, and `--mark-touch`, which
 * is whatever the drawing's own pixels have to be to make 44 of the member's.
 */

/** A circle a card is shown for: what it is, and the element to stand the card beside. */
export interface Pointed {
  position: Position;
  mark: Mark;
  element: HTMLElement;
}

/** A Mark's place on the sheet while a hand is still holding it. */
interface Held {
  markId: string;
  x: number;
  y: number;
  moved: boolean;
}

/**
 * Where the pointer last was by its own account, anywhere on the page.
 *
 * A browser tells a circle the pointer has arrived whenever the page moves under a pointer that
 * is lying still — a scroll, or a new page drawn where the last one was clicked. That is the page
 * arriving at the pointer, and it has the pointer's last place to the pixel; a hand that moved
 * has a new one. `pointerenter` comes before the `pointermove` of the same movement, so what is
 * here when a circle is entered is still where the pointer was before.
 */
const pointerWas = { x: Number.NaN, y: Number.NaN };
if (typeof window !== 'undefined') {
  const remember = (event: globalThis.PointerEvent) => {
    pointerWas.x = event.clientX;
    pointerWas.y = event.clientY;
  };
  window.addEventListener('pointermove', remember, { capture: true, passive: true });
  window.addEventListener('pointerdown', remember, { capture: true, passive: true });
}

export interface MarkLayerProps {
  positions: Position[];
  /** Which Position is being read — all of its circles light, because they are one Position. */
  selectedPositionId: string | null;
  /**
   * And which of them, for a number the factory printed more than once.
   *
   * The Position is what a member is reading; *this* is where they are reading it. Selecting the
   * number again moves it on to the next circle (story 48), and a member who cannot see which
   * one they are at has been taken somewhere without being told where.
   */
  selectedMarkId: string | null;
  /**
   * The numbers the drawing has been asked about, or `null` when it has been asked nothing.
   *
   * **What it does is recede everything else**, rather than paint these a second colour: the one
   * accent this archive has already means "the Position being pointed at", and a second set of
   * circles wearing it would leave a member to work out which of eleven lit ones they were
   * reading. Receding what is *not* named is the same move the navigator makes about what is not
   * in view, and needs no legend for the same reason.
   *
   * Two panels ask — a member showing the rest of a Sub-assembly, and an Editor showing which
   * numbers have nothing recorded at them — and this deliberately does not know which. **The
   * drawing answers one question at a time**, settled by whatever hands this in; a layer that
   * could light two sets would be a sheet of bright circles meaning two different things.
   *
   * Every circle stays hittable at its full touch size while it is receded. This is a state the
   * member switched on and can switch off, not information taken away from them.
   */
  lit?: ReadonlySet<string> | null;
  /**
   * **The numbers an Editor has picked to remove together** (issue #240), or `null` when nobody
   * is picking. While picking, these are the circles that wear the Mark's blue — several
   * Positions pointed at at once — and a press on a circle is `onSelect` once, never twice, since
   * it toggles rather than reads.
   */
  picked?: ReadonlySet<string> | null;
  onSelect: (position: Position, mark: Mark) => void;
  /**
   * A pointer that can hover came to rest on a circle, or keyboard focus arrived at one — and
   * `null` when it left. What the page shows for it is the card beside the circle (issue #35).
   * A touch is a press and never a rest, so a finger only ever selects.
   */
  onPoint?: ((pointed: Pointed | null) => void) | undefined;
  /** The circle a card is being shown for, which says so to a screen reader. */
  pointedMarkId?: string | null;
  /**
   * Moving a circle an Editor put in the wrong place. Absent for a member, which is what makes
   * the drawing read-only rather than a control surface with the actions hidden.
   */
  onMove?: ((markId: string, to: MarkPoint) => Promise<unknown>) | undefined;
  /**
   * The circles stay on the sheet but take no press — while an Editor is drawing an outline,
   * where a press on a circle is a corner placed on it (issue #113).
   */
  quiet?: boolean;
  /**
   * **Typed numbers** (issue #250): every circle is a disc with its Position's number typed
   * upright, not only an Illegible one. Never on a Sample, which carries nothing the club added.
   */
  typed?: boolean;
  /**
   * The discs let the print through, while an Editor places or moves Marks, so a ring can be
   * aimed at the printed digits underneath it. Solid again for reading.
   */
  seeThrough?: boolean;
  /**
   * The scan's thumbnail, which a typed disc takes its paper and its ink from. Without one, or
   * until it has been read, a disc is plain paper white.
   */
  paperFrom?: string | null;
  /** The scan as the viewer shows it, which the ink of a typed number is read off. */
  inkFrom?: string | null;
}

export function MarkLayer({
  positions,
  selectedPositionId,
  selectedMarkId,
  lit = null,
  picked = null,
  onSelect,
  onPoint,
  pointedMarkId = null,
  onMove,
  quiet = false,
  typed = false,
  seeThrough = false,
  paperFrom = null,
  inkFrom = null,
}: MarkLayerProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  // Read only for a sheet that has a typed number on it: every other sheet shows its own print.
  const anyTyped =
    typed || positions.some((position) => position.marks.some((mark) => mark.illegible));
  const sheet = useSheetPaper(anyTyped ? paperFrom : null, inkFrom);
  const frame = useRef(0);

  /**
   * The drag lives in a ref and is *mirrored* into state for rendering. Both, deliberately: a
   * handler that closed over the state would be a new function on every frame of a drag, and
   * the whole point of memoising a circle is that dragging one does not re-render the other
   * hundred and ninety-nine.
   */
  const heldRef = useRef<Held | null>(null);
  const [held, setHeld] = useState<Held | null>(null);

  const settle = useCallback((next: Held | null) => {
    heldRef.current = next;
    setHeld(next);
  }, []);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  /** Where a pointer is on the sheet, as fractions of it — this layer *is* the sheet. */
  const pointOnSheet = useCallback((event: { clientX: number; clientY: number }) => {
    const box = layerRef.current?.getBoundingClientRect();
    if (!box || box.width <= 0 || box.height <= 0) {
      return null;
    }
    return {
      x: fraction(event.clientX - box.left, box.width),
      y: fraction(event.clientY - box.top, box.height),
    };
  }, []);

  const takeHold = useCallback(
    (mark: Mark, event: PointerEvent<HTMLButtonElement>) => {
      if (!onMove) {
        return;
      }
      event.currentTarget.setPointerCapture(event.pointerId);
      settle({ markId: mark.id, x: mark.x, y: mark.y, moved: false });
    },
    [onMove, settle],
  );

  const dragTo = useCallback(
    (mark: Mark, event: PointerEvent<HTMLButtonElement>) => {
      if (heldRef.current?.markId !== mark.id || frame.current !== 0) {
        return;
      }

      const at = pointOnSheet(event);
      if (!at) {
        return;
      }

      // One place a frame, like the sheet underneath it: a pointer reports far faster than
      // anything should re-render, and a circle only has to keep up with a thumb.
      frame.current = requestAnimationFrame(() => {
        frame.current = 0;
        settle({ markId: mark.id, ...at, moved: true });
      });
    },
    [pointOnSheet, settle],
  );

  const letGo = useCallback(
    (mark: Mark, event: PointerEvent<HTMLButtonElement>) => {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }

      const holding = heldRef.current;
      if (holding?.markId !== mark.id) {
        return;
      }

      // A press that never moved is somebody reading, not somebody correcting, and it is the
      // click that answers it. Nothing is written for a circle that stayed where it was.
      if (!holding.moved || !onMove) {
        settle(null);
        return;
      }

      // Held until the archive has it. Letting go the moment the request leaves would snap the
      // circle back to where it started and then move it again, which reads as a glitch rather
      // than as a drag. If the request fails it snaps back once, which is the truth.
      void onMove(mark.id, { x: holding.x, y: holding.y }).finally(() => settle(null));
    },
    [onMove, settle],
  );

  /**
   * **One card, and two things that can ask for it: the pointer and the keyboard.**
   *
   * The pointer has it for as long as it is on a circle, and a pointer that moves on to a circle
   * takes it. But a pointer lying still is not asking: with the keyboard on one circle, the page
   * scrolling another under a mouse nobody is holding does not take the card away from the circle
   * being tabbed through, and a pointer leaving a circle gives the card back to the keyboard's
   * rather than putting it away.
   */
  const pointerOn = useCallback(
    (position: Position, mark: Mark, event: PointerEvent<HTMLButtonElement>) => {
      const element = event.currentTarget;
      const keyboardIsOn = layerRef.current?.querySelector('.drawing-mark:focus-visible') ?? null;
      const moved = event.clientX !== pointerWas.x || event.clientY !== pointerWas.y;
      if (keyboardIsOn === null || keyboardIsOn === element || moved) {
        onPoint?.({ position, mark, element });
      }
    },
    [onPoint],
  );
  const pointerOff = useCallback(
    (left: HTMLButtonElement) => {
      const keyboardIsOn =
        layerRef.current?.querySelector<HTMLElement>('.drawing-mark:focus-visible') ?? null;
      if (keyboardIsOn === null) {
        onPoint?.(null);
        return;
      }
      if (keyboardIsOn === left) {
        return;
      }
      for (const position of positions) {
        const mark = position.marks.find((each) => each.id === keyboardIsOn.dataset.mark);
        if (mark) {
          onPoint?.({ position, mark, element: keyboardIsOn });
          return;
        }
      }
    },
    [onPoint, positions],
  );

  return (
    <div
      ref={layerRef}
      className="drawing-marks"
      data-testid="drawing-marks"
      data-quiet={quiet}
      data-see-through={seeThrough}
      style={sheet?.ink ? ({ '--sheet-ink': sheet.ink } as CSSProperties) : undefined}
    >
      {positions.map((position) =>
        position.marks.map((mark) => {
          const at = held?.markId === mark.id ? { ...mark, x: held.x, y: held.y } : mark;
          return (
            <MarkCircle
              key={mark.id}
              mark={at}
              paper={typed || mark.illegible ? sheet?.paperAt(at.x, at.y) : undefined}
              position={position}
              selected={picked ? picked.has(position.id) : position.id === selectedPositionId}
              current={picked === null && mark.id === selectedMarkId}
              picking={picked !== null}
              subdued={lit !== null && !lit.has(position.id)}
              lit={lit !== null && lit.has(position.id)}
              typed={typed || mark.illegible}
              movable={onMove !== undefined}
              described={mark.id === pointedMarkId}
              onSelect={onSelect}
              onPoint={onPoint}
              onPointerOn={pointerOn}
              onPointerOff={pointerOff}
              onTakeHold={takeHold}
              onDragTo={dragTo}
              onLetGo={letGo}
            />
          );
        }),
      )}
    </div>
  );
}

/**
 * One circle, memoised: a Tavola carries hundreds of them, and everything above is arranged so
 * that dragging one changes the props of exactly one.
 */
const MarkCircle = memo(function MarkCircle({
  mark,
  position,
  selected,
  current,
  subdued,
  lit,
  typed,
  paper,
  movable,
  picking,
  described,
  onSelect,
  onPoint,
  onPointerOn,
  onPointerOff,
  onTakeHold,
  onDragTo,
  onLetGo,
}: {
  mark: Mark;
  position: Position;
  selected: boolean;
  current: boolean;
  /** Not one of the numbers the drawing has been asked about, while it has been asked. */
  subdued: boolean;
  /** One of the numbers the drawing has been asked about. */
  lit: boolean;
  /** Drawn as a disc with the number typed in: an Illegible Mark, or a Tavola's Typed numbers. */
  typed: boolean;
  /** The sheet's paper round a typed Mark, once the scan has been read. */
  paper: string | undefined;
  movable: boolean;
  /** A press toggles it in a selection, so it must arrive once, not as a press and a click. */
  picking: boolean;
  /** A card beside it is saying what is here. */
  described: boolean;
  onSelect: (position: Position, mark: Mark) => void;
  onPoint: MarkLayerProps['onPoint'];
  /** The pointer came to rest on it, or the page brought it under a pointer lying still. */
  onPointerOn: (position: Position, mark: Mark, event: PointerEvent<HTMLButtonElement>) => void;
  onPointerOff: (left: HTMLButtonElement) => void;
  onTakeHold: (mark: Mark, event: PointerEvent<HTMLButtonElement>) => void;
  onDragTo: (mark: Mark, event: PointerEvent<HTMLButtonElement>) => void;
  onLetGo: (mark: Mark, event: PointerEvent<HTMLButtonElement>) => void;
}) {
  return (
    <button
      type="button"
      className="drawing-mark"
      data-testid="drawing-mark"
      data-mark={mark.id}
      data-position={position.number}
      data-selected={selected}
      // Which of a number's several circles is the one being read. It is the same blue, ringed
      // once more — a member cycling through four of them watches the heavier ring move.
      data-current={selected && current}
      // And which of them are not what the drawing was asked about.
      data-subdued={subdued}
      // And which are: they wear the full ring, as a circle pointed at does.
      data-lit={lit}
      data-illegible={mark.illegible}
      data-typed={typed}
      aria-label={`Position ${position.number}`}
      aria-pressed={selected}
      aria-describedby={described ? MARK_CARD_ID : undefined}
      style={
        {
          left: `${mark.x * 100}%`,
          top: `${mark.y * 100}%`,
          '--mark-paper': paper,
        } as CSSProperties
      }
      /*
       * **Pointing at a circle reads it, and the sheet is still the member's to drag.**
       *
       * Selecting on the press rather than on the click is what makes both of those true at
       * once. The viewer captures the pointer to pan, which on a press that began here would
       * take the click with it — so a circle that waited for one would either never be read, or
       * would have to stop the press and leave a member unable to drag a sheet by the part of
       * it that has a circle on it. On a Tavola carrying two hundred, that is most of the sheet.
       *
       * While the marking tool is on it is the other way round: a press on a circle is an
       * Editor picking it up, so it does stop there and the drawing stays where it is.
       */
      onPointerDown={(event) => {
        onSelect(position, mark);
        if (!movable) {
          return;
        }
        event.stopPropagation();
        onTakeHold(mark, event);
      }}
      onPointerMove={movable ? (event) => onDragTo(mark, event) : undefined}
      onPointerUp={movable ? (event) => onLetGo(mark, event) : undefined}
      onPointerCancel={movable ? (event) => onLetGo(mark, event) : undefined}
      // For a keyboard, which produces a click and no press at all. Reading twice is harmless;
      // toggling twice is no toggle, so while picking only the keyboard's click counts.
      onClick={(event) => {
        if (!picking || event.detail === 0) {
          onSelect(position, mark);
        }
      }}
      onPointerEnter={(event) => {
        if (event.pointerType !== 'touch') {
          onPointerOn(position, mark, event);
        }
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== 'touch') {
          onPointerOff(event.currentTarget);
        }
      }}
      // Focus the keyboard brought, and not the focus a press leaves behind: a finger that tapped
      // a circle has selected it, and a card over the reading would be in the way.
      onFocus={(event) => {
        if (event.currentTarget.matches(':focus-visible')) {
          onPoint?.({ position, mark, element: event.currentTarget });
        }
      }}
      onBlur={() => onPoint?.(null)}
    >
      {typed && (
        // The Position's number, typed upright, as large in the ring as the factory's own: one or
        // two digits at one size, as the print has them, and a longer number smaller to fit.
        <span
          className="drawing-mark-number"
          data-testid="drawing-mark-number"
          aria-hidden
          style={{ '--mark-digits': Math.max(position.number.length, 2.2) } as CSSProperties}
        >
          {position.number}
        </span>
      )}
    </button>
  );
});

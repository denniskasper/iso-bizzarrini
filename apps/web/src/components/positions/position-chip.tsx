import type { Position } from '@/lib/api';
import { cn } from '@/lib/utils';

/**
 * One number off the sheet, as a thing to point at.
 *
 * **The sheet's numbers are set one way, here.** They appear in three places — every number on
 * the drawing, the numbers in a Sub-assembly, and the numbers a Position is linked to — and a
 * member has to read them as the same object in all three: monospace and tabular like every
 * factory number in this archive, ruled, and wearing the archive's broken rule when the drawing
 * does not print them.
 *
 * The Mark's ultramarine marks the one being read, which the visual language sanctions for a Mark **and
 * the Position it belongs to wherever else that Position appears** — the circle on the sheet and
 * this chip are one thing being pointed at.
 */
export function PositionChip({
  position,
  selected,
  onSelect,
  testId = 'position-chip',
  cell = false,
  title,
}: {
  position: Position;
  selected: boolean;
  /** `run` is a Shift+click: everything from the last one chosen to this one (issue #240). */
  onSelect: (position: Position, how: { run: boolean }) => void;
  /** Which list this is one of, for the seam that has to tell the three apart. */
  testId?: string;
  /**
   * One cell of the sheet's table of numbers, which sizes it: as wide as its column, and shorter
   * under a pointer than under a thumb. Anywhere else a chip is a control like any other.
   */
  cell?: boolean;
  /** What a pointer resting on it is told: the part that sits at the number. */
  title?: string | undefined;
}) {
  const undrawn = position.marks.length === 0;

  return (
    <button
      type="button"
      data-testid={testId}
      data-position={position.number}
      aria-pressed={selected}
      title={title}
      onClick={(event) => onSelect(position, { run: event.shiftKey })}
      className={cn(
        'tabular inline-flex items-center justify-center',
        cell ? 'number-cell' : 'h-control min-w-control px-3',
        'rounded-md border text-sm transition-colors duration-150 ease-[var(--ease-out-quick)]',
        undrawn ? 'border-dashed border-line-strong text-muted' : 'border-line-strong text-text',
        selected
          ? 'border-mark bg-mark text-mark-contrast'
          : 'bg-surface-raised hover:bg-surface-sunken',
      )}
    >
      {position.number}
      {undrawn && <span className="sr-only">, listed but not drawn</span>}
    </button>
  );
}

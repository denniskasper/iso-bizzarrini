import type { ReactNode } from 'react';
import { PositionChip } from '@/components/positions/position-chip';
import type { Position } from '@/lib/api';

/**
 * Every number on the sheet at once, in the order the factory printed them.
 *
 * **The sheet's numbers as a single glance**, and the Editor's way into the marking tool. What
 * sits at each of them is the index beside the drawing; this is the same numbers with the words
 * taken away, which is what makes two hundred of them fit on one screen — dense and calm, set
 * the way this archive sets every factory number, monospace and tabular and ruled. A number the
 * drawing does not show wears a broken rule, which is a printer's own way of saying "listed
 * here, not on the plate".
 *
 * **Set as a table, in columns**, so the eye runs down them as it does down a printed index, and
 * the cells are no taller than a pointer needs: a hand on a phone still gets the full control.
 * The words are not gone, only out of the way — a pointer resting on a number is told what sits
 * at it — and the one mark that needs explaining is shown beside its explanation, not described.
 *
 * **Selecting one reads it and leaves the drawing where it is.** Being taken to a circle is what
 * the index beside the sheet does (story 47), because there the drawing is on the screen and the
 * movement is the answer; from down here the sheet is above the member and a drawing that panned
 * out of sight would be a gesture nobody watched.
 *
 * **What is deliberately not here is a count of them.** How much of a Tavola is still to do is
 * answered beside the drawing, where the numbers it names are numbers to go and work on; this is
 * what a member reads, and to a member the sheet is simply what it is.
 */
export function PositionList({
  positions,
  selectedPositionId,
  onSelect,
  picking = null,
  action,
  titles = null,
}: {
  positions: Position[];
  selectedPositionId: string | null;
  onSelect: (position: Position) => void;
  /**
   * **Picking numbers to remove together** (issue #240), while an Editor has asked to: a press
   * toggles a number instead of reading it, and Shift+click picks the run up to it.
   */
  picking?: {
    picked: ReadonlySet<string>;
    onPick: (position: Position, how: { run: boolean }) => void;
  } | null;
  /** Whatever this screen offers about the sheet as a whole — the Editor's way in. */
  action?: ReactNode;
  /** What sits at each number, by Position, for a pointer resting on one; `null` until known. */
  titles?: ReadonlyMap<string, string> | null;
}) {
  const anyUndrawn = positions.some((position) => position.marks.length === 0);

  return (
    <section aria-labelledby="positions">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div>
          <h2 id="positions" className="label flex items-baseline gap-3">
            Every number on this drawing
            {positions.length > 0 && (
              <span className="tag tabular font-normal">{positions.length}</span>
            )}
          </h2>
          <p className="mt-2 max-w-measure text-sm text-pretty text-muted">
            {positions.length === 0
              ? 'No positions recorded yet.'
              : picking
                ? 'Every number the factory printed on this drawing.'
                : 'Select a number to read what sits at it.'}
          </p>
        </div>
        {action}
      </div>

      {positions.length > 0 && (
        <ul className="number-grid mt-5 border-t border-line pt-5">
          {positions.map((position) => (
            // A number too long for one column, `12 bis`, takes two.
            <li key={position.id} className={position.number.length > 3 ? 'col-span-2' : undefined}>
              <PositionChip
                cell
                position={position}
                selected={
                  picking ? picking.picked.has(position.id) : position.id === selectedPositionId
                }
                onSelect={picking ? picking.onPick : onSelect}
                title={titles?.get(position.id)}
              />
            </li>
          ))}
        </ul>
      )}

      {/* The one mark in the table that needs saying, shown as it is drawn. */}
      {anyUndrawn && (
        <p className="mt-4 flex items-center gap-2 text-sm text-muted" data-testid="number-key">
          <span aria-hidden className="number-key" />
          Listed by the catalog, but not on the drawing
        </p>
      )}
    </section>
  );
}

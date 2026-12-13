import { useId, type ComponentProps, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * A labelled input. Plain and unambiguous, in the Google half of the direction: a small
 * label in the sentence's own case, a ruled box, and a note underneath when there is something worth saying.
 *
 * The label is always present and never a placeholder. An Editor typing a Sezione into a form
 * has the paper catalog in their other hand, and a field whose name vanishes the moment they
 * start typing is a field they have to empty to check.
 */
export function Field({
  label,
  hint,
  mono = false,
  suggestions,
  beside,
  labelBeside = false,
  className,
  ...props
}: ComponentProps<'input'> & {
  label: string;
  hint?: ReactNode;
  /**
   * The label on the box's own line from `lg` up, where the field heads a column that is short
   * of height and long enough in width for both. Still a label, and still always there.
   */
  labelBeside?: boolean;
  /**
   * Printed beside the box, on its line, and never part of what is typed — a Specification's
   * Unit, which is read from its name and so is something an Editor can see but not choose.
   */
  beside?: ReactNode;
  /** Set the value in the mono face — every number the factory printed is an identifier. */
  mono?: boolean;
  /**
   * What has been typed here before, offered rather than imposed. A `datalist` and not a
   * `select`, for a value where the Editor must still be able to write something that is not
   * on the list.
   */
  suggestions?: readonly string[];
}) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const listId = suggestions && suggestions.length > 0 ? `${id}-list` : undefined;

  return (
    <div
      className={cn(
        'flex flex-col gap-2',
        labelBeside && 'lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-4',
        className,
      )}
    >
      <label htmlFor={id} className={cn('label', labelBeside && 'lg:shrink-0')}>
        {label}
      </label>
      <div className={cn('flex items-center gap-3', labelBeside && 'lg:min-w-0 lg:flex-1')}>
        <input
          id={id}
          aria-describedby={hintId}
          list={listId}
          className={cn(
            'h-control w-full min-w-0 rounded-md border border-line-strong bg-surface-raised px-3',
            'text-base text-text transition-colors duration-150 ease-[var(--ease-out-quick)]',
            'placeholder:text-faint hover:border-line-strong focus:border-accent-ink',
            mono && 'tabular',
          )}
          {...props}
        />
        {beside}
      </div>
      {listId && (
        <datalist id={listId}>
          {suggestions?.map((suggestion) => (
            <option key={suggestion} value={suggestion} />
          ))}
        </datalist>
      )}
      {hint && (
        <p id={hintId} className={cn('text-xs text-pretty text-faint', labelBeside && 'lg:w-full')}>
          {hint}
        </p>
      )}
    </div>
  );
}

/**
 * The same field, for the handful of values that are genuinely a **fixed set** — the four kinds
 * of Equivalent, the three conditions an offer can be in, the four currencies these cars trade
 * in. Each of them is a check constraint in the database, so a box an Editor could type into
 * would be a box that mostly produces refusals.
 *
 * That is the whole test for using this rather than `Field`'s `suggestions`: is there anything
 * an Editor could rightly enter that is not on the list? A currency is chosen, because there is
 * no fifth; so is a Category, because the list is an Administrator's and a name typed into a
 * form is not how it grows.
 */
export function Select({
  label,
  hint,
  mono = false,
  children,
  className,
  ...props
}: ComponentProps<'select'> & {
  label: string;
  hint?: ReactNode;
  /**
   * Set the options in the mono face — for the one fixed set whose members are *numbers the
   * factory printed*, which are identifiers wherever they appear and not only in prose.
   */
  mono?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <select
        id={id}
        aria-describedby={hintId}
        className={cn(
          'h-control w-full rounded-md border border-line-strong bg-surface-raised px-3',
          'text-base text-text transition-colors duration-150 ease-[var(--ease-out-quick)]',
          'hover:border-line-strong focus:border-accent-ink',
          mono && 'tabular',
        )}
        {...props}
      >
        {children}
      </select>
      {hint && (
        <p id={hintId} className="text-xs text-pretty text-faint">
          {hint}
        </p>
      )}
    </div>
  );
}

/**
 * The same field, for the prose an Editor writes rather than the numbers they copy.
 *
 * A description, a transcribed catalog note, what the club has worked out — these run to
 * sentences, and a single-line box that scrolls sideways is one an Editor cannot re-read before
 * they file it. Everything else about it is the field above: the label is always present, in the
 * same small weight, because the paper catalog is in the Editor's other hand.
 */
export function TextArea({
  label,
  hint,
  mono = false,
  className,
  ...props
}: ComponentProps<'textarea'> & {
  label: string;
  hint?: ReactNode;
  /**
   * Set the value in the mono face — for the one thing written here that is not prose: a table
   * of the factory's own numbers, pasted out of a spreadsheet. Proportional type would let its
   * columns drift, and a column an Editor cannot see is a column they cannot check.
   */
  mono?: boolean;
}) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <textarea
        id={id}
        aria-describedby={hintId}
        rows={3}
        className={cn(
          'w-full rounded-md border border-line-strong bg-surface-raised px-3 py-2',
          'text-base text-pretty text-text transition-colors duration-150 ease-[var(--ease-out-quick)]',
          'placeholder:text-faint focus:border-accent-ink',
          // Nowrap and scrolled, not wrapped: a wrapped table is a table whose columns no longer
          // line up, and lining up is the only reason it is in this face at all.
          mono && 'tabular overflow-x-auto text-sm text-nowrap',
        )}
        {...props}
      />
      {hint && (
        <p id={hintId} className="text-xs text-pretty text-faint">
          {hint}
        </p>
      )}
    </div>
  );
}

/**
 * A form an Editor opened deliberately, on the panel `.editor-panel` describes: ruled off from
 * the page, headed, and closed by the two actions at its foot.
 */
export function EditorPanel({
  title,
  note,
  children,
  onSubmit,
}: {
  title: string;
  note?: string;
  children: ReactNode;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form onSubmit={onSubmit} className="editor-panel registration-mark animate-rise">
      <h2 className="label">{title}</h2>
      {note && <p className="mt-3 max-w-measure text-sm text-pretty text-muted">{note}</p>}
      <div className="mt-8 flex flex-col gap-6">{children}</div>
    </form>
  );
}

/** What a failed request says, where the eye already is: just above the action that failed. */
export function Refusal({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-sm text-pretty text-alarm">
      {children}
    </p>
  );
}

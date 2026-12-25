import { describe, expect, it } from 'vitest';
import type { ArchiveLoadReport } from '../src/migration/load-archive.js';
import { renderReport } from '../src/migration/report.js';

const NONE = { created: 0, matched: 0 };

const EMPTY: ArchiveLoadReport = {
  archive: 'invented',
  dryRun: false,
  confirmedAgainst: 'an invented drawing',
  dateOrder: 'day-first',
  rowsRead: 0,
  rowsLoaded: 0,
  models: NONE,
  tavole: NONE,
  positions: NONE,
  parts: NONE,
  fieldsFilled: 0,
  listings: NONE,
  fitments: NONE,
  equivalents: NONE,
  sources: NONE,
  subAssemblies: NONE,
  relatedPositions: NONE,
  scans: { ingested: 0, alreadyIngested: 0 },
  equivalentColumns: [],
  rejected: [],
  warnings: [],
};

describe('The report of an archive load', () => {
  it('keeps what a sheet says in its own cell, whatever is written there', () => {
    const report = renderReport({
      ...EMPTY,
      equivalentColumns: [{ column: 'OE|number', kind: 'oem', maker: null }],
      rejected: [{ file: 'parts.csv', line: 7, at: 'pos 2|07', reason: 'read "a\\|b"' }],
    });

    expect(report).toContain('| OE\\|number | oem | *from the sheet* |');
    expect(report).toContain('| parts.csv | 7 | pos 2\\|07 | read "a\\\\\\|b" |');
  });
});

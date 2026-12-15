import { describe, expect, it } from 'vitest';

import { validateFiles } from './fileValidation';

const file = (name: string, size = 10) => new File([new Uint8Array(size)], name);

describe('validateFiles', () => {
  it('accepts gpx, fit and gzipped variants, case-insensitively', () => {
    const { accepted, rejected } = validateFiles(
      [file('a.gpx'), file('b.FIT'), file('c.gpx.gz'), file('d.fit.gz')],
      { maxBytes: 100, maxFiles: 10 },
    );
    expect(accepted).toHaveLength(4);
    expect(rejected).toHaveLength(0);
  });

  it('rejects wrong types, empty files, oversize files and files past the count limit', () => {
    const { accepted, rejected } = validateFiles(
      [
        file('ride.tcx'),
        file('empty.gpx', 0),
        file('big.fit', 500),
        file('ok.gpx'),
        file('extra.gpx'),
      ],
      { maxBytes: 100, maxFiles: 1 },
    );
    expect(accepted.map((f) => f.name)).toEqual(['ok.gpx']);
    expect(rejected.map((r) => r.reason)).toEqual([
      'Not a GPX or FIT file',
      'Empty file',
      'Larger than 0 MB',
      'Only 1 files per upload',
    ]);
  });
});

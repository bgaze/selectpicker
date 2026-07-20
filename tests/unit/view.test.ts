import { describe, expect, it } from 'vitest';
import { buildPositionTable, computeWindow, fullWindow, isVirtual } from '../../src/core/view';

describe('isVirtual', () => {
  it('honors boolean forcing', () => {
    expect(isVirtual(3, true)).toBe(true);
    expect(isVirtual(9999, false)).toBe(false);
  });
  it('engages at the numeric threshold', () => {
    expect(isVirtual(599, 600)).toBe(false);
    expect(isVirtual(600, 600)).toBe(true);
  });
});

describe('buildPositionTable', () => {
  it('computes prefix sums and total', () => {
    const { offsets, total } = buildPositionTable([10, 20, 30]);
    expect(offsets).toEqual([0, 10, 30, 60]);
    expect(total).toBe(60);
  });
  it('handles an empty list', () => {
    expect(buildPositionTable([])).toEqual({ offsets: [0], total: 0 });
  });
});

describe('fullWindow', () => {
  it('renders the whole list with no spacers', () => {
    expect(fullWindow(5)).toEqual({ start: 0, end: 5, padTop: 0, padBottom: 0 });
  });
});

describe('computeWindow', () => {
  const heights = new Array<number>(100).fill(10); // total 1000
  const table = buildPositionTable(heights);

  it('renders the first three chunks at the top', () => {
    const w = computeWindow({ count: 100, table, scrollTop: 0, chunkSize: 40 });
    // currentChunk 0 -> start 0, end min(100, 80)
    expect(w.start).toBe(0);
    expect(w.end).toBe(80);
    expect(w.padTop).toBe(0);
    expect(w.padBottom).toBe(1000 - 800);
  });

  it('windows around the current scroll position', () => {
    // scrollTop 500 -> firstVisible index 50 -> currentChunk 1 -> start 0, end 120->100
    const w = computeWindow({ count: 100, table, scrollTop: 500, chunkSize: 40 });
    expect(w.start).toBe(0);
    expect(w.end).toBe(100);
    expect(w.padTop).toBe(0);
    expect(w.padBottom).toBe(0);
  });

  it('keeps spacers consistent with total height', () => {
    const w = computeWindow({ count: 100, table, scrollTop: 900, chunkSize: 40 });
    // firstVisible 90 -> chunk 2 -> start 40, end 100
    expect(w.start).toBe(40);
    expect(w.end).toBe(100);
    expect(w.padTop).toBe(table.offsets[40]);
    expect(w.padTop + (w.end - w.start) * 10 + w.padBottom).toBe(1000);
  });

  it('returns an empty window for no items', () => {
    expect(
      computeWindow({ count: 0, table: buildPositionTable([]), scrollTop: 0, chunkSize: 40 }),
    ).toEqual({
      start: 0,
      end: 0,
      padTop: 0,
      padBottom: 0,
    });
  });
});

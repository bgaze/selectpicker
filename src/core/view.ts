/**
 * Virtual-scroll math (windowing). Pure functions over item heights — the DOM
 * measurement and scroll wiring live in the dropdown engine. Only the visible
 * window of items is rendered; spacer heights preserve the scrollbar geometry.
 */

/** Whether windowing should engage for `count` items given the option. */
export function isVirtual(count: number, virtualScroll: boolean | number): boolean {
  if (virtualScroll === true) return true;
  if (virtualScroll === false) return false;
  return count >= virtualScroll;
}

export interface PositionTable {
  /** Prefix sums: `offsets[i]` is the top offset of item `i`; length is `count + 1`. */
  offsets: number[];
  /** Total height of all items. */
  total: number;
}

/** Build the cumulative position table from per-item heights. */
export function buildPositionTable(heights: number[]): PositionTable {
  const offsets = new Array<number>(heights.length + 1);
  offsets[0] = 0;
  for (let i = 0; i < heights.length; i += 1) {
    offsets[i + 1] = offsets[i]! + heights[i]!;
  }
  return { offsets, total: offsets[heights.length]! };
}

export interface Window {
  /** First rendered item index (inclusive). */
  start: number;
  /** Last rendered item index (exclusive). */
  end: number;
  /** Spacer height above the window. */
  padTop: number;
  /** Spacer height below the window. */
  padBottom: number;
}

export interface WindowParams {
  count: number;
  table: PositionTable;
  scrollTop: number;
  chunkSize: number;
}

/** The whole list as a single window (non-virtual path). */
export function fullWindow(count: number): Window {
  return { start: 0, end: count, padTop: 0, padBottom: 0 };
}

/** Index of the first item whose bottom edge is past `scrollTop`. */
function firstVisibleIndex(offsets: number[], count: number, scrollTop: number): number {
  for (let i = 0; i < count; i += 1) {
    if (offsets[i + 1]! > scrollTop) return i;
  }
  return Math.max(0, count - 1);
}

/**
 * Compute the render window: three chunks around the one currently at the top,
 * with spacer heights above/below. Mirrors the legacy chunked windowing.
 */
export function computeWindow({ count, table, scrollTop, chunkSize }: WindowParams): Window {
  if (count === 0) return { start: 0, end: 0, padTop: 0, padBottom: 0 };

  const { offsets, total } = table;
  const currentChunk = Math.floor(firstVisibleIndex(offsets, count, scrollTop) / chunkSize);
  const start = Math.max(0, (currentChunk - 1) * chunkSize);
  const end = Math.min(count, (currentChunk + 2) * chunkSize);

  return {
    start,
    end,
    padTop: offsets[start]!,
    padBottom: total - offsets[end]!,
  };
}

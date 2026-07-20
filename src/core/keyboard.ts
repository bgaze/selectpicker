/**
 * Keyboard navigation logic (pure): which item becomes active for a nav key, and
 * type-ahead matching with an 800 ms buffer. The component wires these to DOM
 * focus/scroll and selection; this module holds no DOM state.
 */
import { normalizeToBase } from './search';
import type { Item, OptionItem } from './types';

/** Reset the type-ahead buffer this long after the last keystroke. */
export const TYPE_AHEAD_RESET_MS = 800;

export type NavKey = 'up' | 'down' | 'home' | 'end';

/** Positions (into the view array) of options that can be highlighted. */
export function navigablePositions(view: Item[]): number[] {
  const positions: number[] = [];
  view.forEach((item, i) => {
    if (item.type === 'option' && !item.disabled) positions.push(i);
  });
  return positions;
}

/**
 * The next active position for a nav key, wrapping around. `current` is the
 * present active position (or -1 for none). Returns -1 when nothing is navigable.
 */
export function moveActive(navigable: number[], current: number, key: NavKey): number {
  if (navigable.length === 0) return -1;
  const len = navigable.length;
  const at = navigable.indexOf(current);

  switch (key) {
    case 'home':
      return navigable[0]!;
    case 'end':
      return navigable[len - 1]!;
    case 'down':
      return at === -1 ? navigable[0]! : navigable[(at + 1) % len]!;
    case 'up':
      return at === -1 ? navigable[len - 1]! : navigable[(at - 1 + len) % len]!;
  }
}

function prepare(value: string, normalize: boolean): string {
  return (normalize ? normalizeToBase(value) : value).toUpperCase();
}

function isRepeatedChar(buffer: string): boolean {
  return buffer.length > 1 && [...buffer].every((c) => c === buffer[0]);
}

/**
 * Find the position of the next option matching the type-ahead buffer.
 * A repeated single char (e.g. "aaa") cycles through matches after `from`;
 * a growing buffer matches the first option from the top. Returns -1 if none.
 */
export function matchTypeAhead(
  view: Item[],
  buffer: string,
  from: number,
  normalize: boolean,
): number {
  if (!buffer) return -1;

  const collapsed = isRepeatedChar(buffer);
  const needle = prepare(collapsed ? buffer[0]! : buffer, normalize);
  const options = navigablePositions(view);
  if (options.length === 0) return -1;

  const matches = (pos: number): boolean => {
    const item = view[pos] as OptionItem;
    return prepare(item.text, normalize).startsWith(needle);
  };

  if (collapsed || buffer.length === 1) {
    // Cycle: search the options after the current one, wrapping. When nothing is
    // active (from not in options), startAt is -1 so the first option is included.
    const startAt = options.indexOf(from);
    for (let step = 1; step <= options.length; step += 1) {
      const pos = options[(startAt + step) % options.length]!;
      if (matches(pos)) return pos;
    }
    return -1;
  }

  // Multi-char: first match from the top (stable as the buffer grows).
  for (const pos of options) {
    if (matches(pos)) return pos;
  }
  return -1;
}

/** A time-boxed type-ahead buffer. */
export class TypeAheadBuffer {
  private buffer = '';
  private lastAt = 0;
  private readonly now: () => number;

  constructor(now: () => number = () => Date.now()) {
    this.now = now;
  }

  /** Append a character, resetting the buffer if the pause exceeded the window. */
  push(char: string): string {
    const t = this.now();
    if (t - this.lastAt > TYPE_AHEAD_RESET_MS) this.buffer = '';
    this.lastAt = t;
    this.buffer += char;
    return this.buffer;
  }

  clear(): void {
    this.buffer = '';
  }
}

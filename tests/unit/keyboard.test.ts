import { describe, expect, it } from 'vitest';
import {
  TYPE_AHEAD_RESET_MS,
  TypeAheadBuffer,
  matchTypeAhead,
  moveActive,
  navigablePositions,
} from '../../src/core/keyboard';
import { normalizeSource } from '../../src/core/data';
import { resolveOptions } from '../../src/core/defaults';

const view = (list: Parameters<typeof normalizeSource>[0]) =>
  normalizeSource(list, resolveOptions());

describe('navigablePositions', () => {
  it('skips dividers, group headers and disabled options', () => {
    const items = view([
      { text: 'Group', children: [{ text: 'A' }, { text: 'B', disabled: true }] },
      { divider: true },
      { text: 'C' },
    ]);
    // [group-label, A, B(disabled), divider, C]
    expect(navigablePositions(items)).toEqual([1, 4]);
  });
});

describe('moveActive', () => {
  const nav = [1, 4, 5];

  it('starts at first/last when nothing is active', () => {
    expect(moveActive(nav, -1, 'down')).toBe(1);
    expect(moveActive(nav, -1, 'up')).toBe(5);
  });

  it('moves and wraps', () => {
    expect(moveActive(nav, 1, 'down')).toBe(4);
    expect(moveActive(nav, 5, 'down')).toBe(1);
    expect(moveActive(nav, 1, 'up')).toBe(5);
  });

  it('jumps to home/end', () => {
    expect(moveActive(nav, 4, 'home')).toBe(1);
    expect(moveActive(nav, 1, 'end')).toBe(5);
  });

  it('returns -1 when nothing is navigable', () => {
    expect(moveActive([], -1, 'down')).toBe(-1);
  });
});

describe('matchTypeAhead', () => {
  const items = view([
    { text: 'Apple' },
    { text: 'Apricot' },
    { text: 'Banana' },
    { text: 'Cherry' },
  ]);

  it('jumps to the first match of a single char (cycling)', () => {
    // from -1: first option after position -1 that starts with A -> Apple (pos 0)
    expect(matchTypeAhead(items, 'a', -1, false)).toBe(0);
    // from 0: next A after Apple -> Apricot (pos 1)
    expect(matchTypeAhead(items, 'a', 0, false)).toBe(1);
    // repeated char cycles like a single char
    expect(matchTypeAhead(items, 'aaa', 1, false)).toBe(0);
  });

  it('matches the first option for a growing multi-char buffer', () => {
    expect(matchTypeAhead(items, 'apr', 0, false)).toBe(1);
    expect(matchTypeAhead(items, 'ban', -1, false)).toBe(2);
  });

  it('returns -1 when nothing matches', () => {
    expect(matchTypeAhead(items, 'z', -1, false)).toBe(-1);
  });

  it('honors accent normalization', () => {
    const accented = view([{ text: 'Éclair' }, { text: 'Baba' }]);
    expect(matchTypeAhead(accented, 'e', -1, false)).toBe(-1);
    expect(matchTypeAhead(accented, 'e', -1, true)).toBe(0);
  });
});

describe('TypeAheadBuffer', () => {
  it('accumulates within the window and resets after it', () => {
    let t = 1000;
    const buf = new TypeAheadBuffer(() => t);
    expect(buf.push('a')).toBe('a');
    t += 100;
    expect(buf.push('b')).toBe('ab');
    t += TYPE_AHEAD_RESET_MS + 1;
    expect(buf.push('c')).toBe('c');
  });

  it('clears on demand', () => {
    const buf = new TypeAheadBuffer(() => 0);
    buf.push('x');
    buf.clear();
    expect(buf.push('y')).toBe('y');
  });
});

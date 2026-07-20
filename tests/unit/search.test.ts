import { describe, expect, it } from 'vitest';
import { filterModel, hasResults, matchOption, normalizeToBase } from '../../src/core/search';
import { normalizeSource } from '../../src/core/data';
import { resolveOptions } from '../../src/core/defaults';
import type { OptionItem } from '../../src/core/types';

const opts = (o = {}) => resolveOptions(o);

function options(list: Parameters<typeof normalizeSource>[0]) {
  return normalizeSource(list, opts());
}

describe('normalizeToBase', () => {
  it('strips diacritics', () => {
    expect(normalizeToBase('Crème Brûlée')).toBe('Creme Brulee');
    expect(normalizeToBase('Ångström')).toBe('Angstrom');
  });
});

describe('matchOption', () => {
  const [apple] = options([{ text: 'Apple' }]) as OptionItem[];

  it('contains (default) is case-insensitive', () => {
    expect(matchOption(apple!, 'ppl', opts())).toBe(true);
    expect(matchOption(apple!, 'APP', opts())).toBe(true);
    expect(matchOption(apple!, 'xyz', opts())).toBe(false);
  });

  it('startsWith only matches prefixes', () => {
    const o = opts({ searchMatch: 'startsWith' });
    expect(matchOption(apple!, 'App', o)).toBe(true);
    expect(matchOption(apple!, 'ppl', o)).toBe(false);
  });

  it('searches subtext and tokens', () => {
    const [item] = options([{ text: 'A', subtext: 'fruit', tokens: 'pomme' }]) as OptionItem[];
    expect(matchOption(item!, 'fruit', opts())).toBe(true);
    expect(matchOption(item!, 'pomme', opts())).toBe(true);
  });

  it('honors accent-insensitive normalization', () => {
    const [item] = options([{ text: 'Crème' }]) as OptionItem[];
    expect(matchOption(item!, 'creme', opts())).toBe(false);
    expect(matchOption(item!, 'creme', opts({ searchNormalize: true }))).toBe(true);
  });

  it('strips tags from custom content before matching', () => {
    const [item] = options([{ text: 'x', content: '<b>Bold</b> text' }]) as OptionItem[];
    expect(matchOption(item!, 'Bold text', opts())).toBe(true);
    expect(matchOption(item!, '<b>', opts())).toBe(false);
  });

  it('supports a custom match function', () => {
    const o = opts({ searchMatch: (h: string, q: string) => h.length === Number(q) });
    const [item] = options([{ text: 'Apple' }]) as OptionItem[];
    expect(matchOption(item!, '5', o)).toBe(true);
  });
});

describe('filterModel', () => {
  it('returns the model unchanged for an empty query', () => {
    const model = options([{ text: 'A' }, { text: 'B' }]);
    expect(filterModel(model, '', opts())).toBe(model);
  });

  it('keeps only matching options', () => {
    const model = options([{ text: 'Apple' }, { text: 'Banana' }, { text: 'Grape' }]);
    const filtered = filterModel(model, 'ap', opts());
    expect(filtered.map((i) => (i as OptionItem).text)).toEqual(['Apple', 'Grape']);
  });

  it('keeps the group header of a matched group and drops empty groups', () => {
    const model = options([
      { text: 'Citrus', children: [{ text: 'Orange' }, { text: 'Lemon' }] },
      { text: 'Berries', children: [{ text: 'Strawberry' }] },
    ]);
    const filtered = filterModel(model, 'orange', opts());
    const types = filtered.map((i) => i.type);
    expect(types).toEqual(['optgroup-label', 'option']);
    expect(hasResults(filtered)).toBe(true);
  });

  it('reports no results when nothing matches', () => {
    const model = options([{ text: 'Apple' }]);
    expect(hasResults(filterModel(model, 'zzz', opts()))).toBe(false);
  });
});

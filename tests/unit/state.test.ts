import { describe, expect, it } from 'vitest';
import { normalizeSelect } from '../../src/core/data';
import { resolveOptions } from '../../src/core/defaults';
import {
  deselectAll,
  getSelectedItems,
  getValue,
  selectAll,
  setValue,
  toggleAt,
} from '../../src/core/state';

function build(html: string, multiple = false) {
  const select = document.createElement('select');
  if (multiple) select.multiple = true;
  select.innerHTML = html;
  const items = normalizeSelect(select, resolveOptions());
  return { select, items };
}

describe('getValue', () => {
  it('single select returns the selected value', () => {
    const { items } = build('<option>A</option><option selected>B</option>');
    expect(getValue(items, false)).toBe('B');
  });

  it('returns null when there is no selection (empty select)', () => {
    const { items } = build('');
    expect(getValue(items, false)).toBeNull();
  });

  it('multiple select returns an array of selected values', () => {
    const { items } = build(
      '<option selected>A</option><option>B</option><option selected>C</option>',
      true,
    );
    expect(getValue(items, true)).toEqual(['A', 'C']);
  });
});

describe('setValue', () => {
  it('sets a single value and mirrors to the <option>', () => {
    const { select, items } = build('<option value="a">A</option><option value="b">B</option>');
    expect(setValue(items, 'b', false)).toBe(true);
    expect(getValue(items, false)).toBe('b');
    expect(select.value).toBe('b');
  });

  it('single select keeps only the first match', () => {
    const { items } = build('<option value="a">A</option><option value="a">A2</option>');
    setValue(items, 'a', false);
    expect(items.filter((i) => i.type === 'option' && i.selected)).toHaveLength(1);
  });

  it('sets multiple values', () => {
    const { select, items } = build(
      '<option value="a">A</option><option value="b">B</option><option value="c">C</option>',
      true,
    );
    setValue(items, ['a', 'c'], true);
    expect(getValue(items, true)).toEqual(['a', 'c']);
    expect(Array.from(select.selectedOptions).map((o) => o.value)).toEqual(['a', 'c']);
  });

  it('clears selection when given null', () => {
    const { items } = build('<option selected>A</option>');
    expect(setValue(items, null, false)).toBe(true);
    expect(getValue(items, false)).toBeNull();
  });

  it('returns false when nothing changes', () => {
    const { items } = build('<option value="a" selected>A</option>');
    expect(setValue(items, 'a', false)).toBe(false);
  });
});

describe('selectAll / deselectAll', () => {
  it('selects every enabled option', () => {
    const { items } = build(
      '<option>A</option><option disabled>B</option><option>C</option>',
      true,
    );
    selectAll(items);
    expect(getValue(items, true)).toEqual(['A', 'C']);
  });

  it('deselects everything', () => {
    const { items } = build('<option selected>A</option><option selected>B</option>', true);
    deselectAll(items);
    expect(getValue(items, true)).toEqual([]);
  });
});

describe('getSelectedItems', () => {
  it('optionally excludes disabled selected options', () => {
    const { items } = build(
      '<option selected>A</option><option selected disabled>B</option>',
      true,
    );
    expect(getSelectedItems(items)).toHaveLength(2);
    expect(getSelectedItems(items, true)).toHaveLength(1);
  });
});

describe('toggleAt', () => {
  it('multiple select toggles just that option', () => {
    const { items } = build('<option>A</option><option>B</option>', true);
    toggleAt(items, 0, true);
    toggleAt(items, 1, true);
    expect(getValue(items, true)).toEqual(['A', 'B']);
    toggleAt(items, 0, true);
    expect(getValue(items, true)).toEqual(['B']);
  });

  it('single select replaces the selection', () => {
    const { items } = build('<option>A</option><option>B</option>');
    toggleAt(items, 0, false);
    toggleAt(items, 1, false);
    expect(getValue(items, false)).toBe('B');
  });

  it('ignores disabled options', () => {
    const { items } = build('<option disabled>A</option>', true);
    expect(toggleAt(items, 0, true)).toBe(false);
  });
});

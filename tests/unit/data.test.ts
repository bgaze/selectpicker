import { describe, expect, it } from 'vitest';
import {
  normalizeSelect,
  normalizeSource,
  optionItems,
  selectableCount,
} from '../../src/core/data';
import { resolveOptions } from '../../src/core/defaults';
import type { GroupLabelItem, OptionItem } from '../../src/core/types';

const opts = (o = {}) => resolveOptions(o);

function select(html: string): HTMLSelectElement {
  const el = document.createElement('select');
  el.innerHTML = html;
  return el;
}

describe('normalizeSelect', () => {
  it('normalizes plain options with sequential indices', () => {
    const items = normalizeSelect(
      select('<option value="a">A</option><option value="b">B</option>'),
      opts(),
    );
    expect(items).toHaveLength(2);
    expect(items.map((i) => i.index)).toEqual([0, 1]);
    expect((items[0] as OptionItem).value).toBe('a');
    expect((items[0] as OptionItem).text).toBe('A');
  });

  it('offsets indices by startIndex (for appended pages)', () => {
    const items = normalizeSelect(select('<option>A</option><option>B</option>'), opts(), 10);
    expect(items.map((i) => i.index)).toEqual([10, 11]);
  });

  it('falls back value to text when no value attribute', () => {
    const items = normalizeSelect(select('<option>Mustard</option>'), opts());
    expect((items[0] as OptionItem).value).toBe('Mustard');
  });

  it('reads data-* attributes', () => {
    const item = normalizeSelect(
      select(
        '<option value="v" data-subtext="sub" data-icon="ic" data-tokens="tok" data-title="ti">Text</option>',
      ),
      opts(),
    )[0] as OptionItem;
    expect(item.subtext).toBe('sub');
    expect(item.icon).toBe('ic');
    expect(item.tokens).toBe('tok');
    expect(item.title).toBe('ti');
  });

  it('uses data-content for display, keeps raw content', () => {
    const item = normalizeSelect(
      select('<option value="v" data-content="<b>Bold</b>">Text</option>'),
      opts(),
    )[0] as OptionItem;
    expect(item.content).toBe('<b>Bold</b>');
    expect(item.display).toBe('<b>Bold</b>');
    expect(item.text).toBe('Text');
  });

  it('tracks selected and disabled', () => {
    const items = normalizeSelect(
      select('<option selected>A</option><option disabled>B</option>'),
      opts(),
    );
    expect((items[0] as OptionItem).selected).toBe(true);
    expect((items[1] as OptionItem).disabled).toBe(true);
  });

  it('excludes hidden options', () => {
    const items = normalizeSelect(
      select(
        '<option>A</option><option hidden>H1</option><option data-hidden="true">H2</option><option style="display: none">H3</option>',
      ),
      opts(),
    );
    expect(items.map((i) => (i as OptionItem).text)).toEqual(['A']);
  });

  it('keeps disabled options by default but drops them with hideDisabled', () => {
    const html = '<option>A</option><option disabled>B</option>';
    expect(normalizeSelect(select(html), opts())).toHaveLength(2);
    expect(normalizeSelect(select(html), opts({ hideDisabled: true }))).toHaveLength(1);
  });

  it('turns data-divider="true" into a divider between options', () => {
    const items = normalizeSelect(
      select('<option>A</option><option data-divider="true"></option><option>B</option>'),
      opts(),
    );
    expect(items.map((i) => i.type)).toEqual(['option', 'divider', 'option']);
  });

  describe('optgroups', () => {
    it('flattens a group into label + options wrapped by dividers', () => {
      const items = normalizeSelect(
        select(
          '<option>Top</option><optgroup label="G" data-max-options="2"><option>A</option><option>B</option></optgroup>',
        ),
        opts(),
      );
      expect(items.map((i) => i.type)).toEqual([
        'option',
        'divider',
        'optgroup-label',
        'option',
        'option',
      ]);
      const label = items[2] as GroupLabelItem;
      expect(label.display).toBe('G');
      expect(label.optId).toBe(0);
      expect(label.maxOptions).toBe(2);
      expect((items[3] as OptionItem).optId).toBe(0);
    });

    it('propagates group disabled to child options', () => {
      const items = normalizeSelect(
        select('<optgroup label="G" disabled><option>A</option></optgroup>'),
        opts(),
      );
      expect((items[items.length - 1] as OptionItem).disabled).toBe(true);
    });

    it('skips empty optgroups (all children hidden)', () => {
      const items = normalizeSelect(
        select('<option>A</option><optgroup label="G"><option hidden>X</option></optgroup>'),
        opts(),
      );
      expect(items.map((i) => i.type)).toEqual(['option']);
    });

    it('never produces leading, trailing or back-to-back dividers', () => {
      const items = normalizeSelect(
        select(
          '<optgroup label="G1"><option>A</option></optgroup><optgroup label="G2"><option>B</option></optgroup>',
        ),
        opts(),
      );
      // G1(label,A) | divider | G2(label,B) — single divider between groups, none at the edges.
      expect(items.map((i) => i.type)).toEqual([
        'optgroup-label',
        'option',
        'divider',
        'optgroup-label',
        'option',
      ]);
    });
  });
});

describe('normalizeSource', () => {
  it('normalizes array items with value/text fallback', () => {
    const items = normalizeSource([{ value: 'a', text: 'A' }, { value: 'b' }], opts());
    expect((items[0] as OptionItem).text).toBe('A');
    expect((items[1] as OptionItem).text).toBe('b');
    expect((items[1] as OptionItem).value).toBe('b');
  });

  it('treats children as an optgroup', () => {
    const items = normalizeSource(
      [
        {
          text: 'Group',
          children: [
            { value: 'a', text: 'A' },
            { value: 'b', text: 'B' },
          ],
        },
      ],
      opts(),
    );
    expect(items.map((i) => i.type)).toEqual(['optgroup-label', 'option', 'option']);
    expect((items[0] as GroupLabelItem).display).toBe('Group');
  });

  it('supports explicit dividers and disabled flags', () => {
    const items = normalizeSource(
      [{ text: 'A' }, { divider: true }, { text: 'B', disabled: true }],
      opts(),
    );
    expect(items.map((i) => i.type)).toEqual(['option', 'divider', 'option']);
    expect((items[2] as OptionItem).disabled).toBe(true);
  });
});

describe('model helpers', () => {
  it('optionItems returns only options', () => {
    const items = normalizeSource([{ text: 'A' }, { divider: true }, { text: 'B' }], opts());
    expect(optionItems(items)).toHaveLength(2);
  });

  it('selectableCount excludes disabled options', () => {
    const items = normalizeSource([{ text: 'A' }, { text: 'B', disabled: true }], opts());
    expect(selectableCount(items)).toBe(1);
  });
});

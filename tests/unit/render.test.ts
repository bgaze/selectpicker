import { describe, expect, it } from 'vitest';
import {
  buildItems,
  renderGroupLabel,
  renderLabel,
  renderNoResults,
  renderOption,
} from '../../src/core/render';
import { normalizeSelect, normalizeSource } from '../../src/core/data';
import { resolveOptions } from '../../src/core/defaults';
import type { GroupLabelItem, OptionItem } from '../../src/core/types';

const opts = (o = {}) => resolveOptions(o);

function items(html: string, options = {}) {
  const el = document.createElement('select');
  el.innerHTML = html;
  return normalizeSelect(el, resolveOptions(options));
}

describe('renderOption', () => {
  it('renders an option li with role, id and aria-selected', () => {
    const item = items('<option value="a" selected>A</option>')[0] as OptionItem;
    const li = renderOption(item, opts(), 'sp1');
    expect(li.getAttribute('role')).toBe('option');
    expect(li.id).toBe('sp1-0');
    expect(li.getAttribute('aria-selected')).toBe('true');
    expect(li.classList.contains('sp__item--selected')).toBe(true);
    expect(li.querySelector('.sp__option')?.textContent).toBe('A');
  });

  it('renders an icon and subtext', () => {
    const item = items('<option data-icon="star" data-subtext="sub">A</option>')[0] as OptionItem;
    const li = renderOption(item, opts({ iconBase: 'bi' }), 'sp');
    const icon = li.querySelector('.sp__icon');
    expect(icon?.className).toContain('bi');
    expect(icon?.className).toContain('star');
    expect(li.querySelector('.sp__subtext')?.textContent).toBe('sub');
  });

  it('renders sanitized custom content and drops scripts', () => {
    const item = items(
      '<option data-content="<b>Bold</b><script>x</script>">A</option>',
    )[0] as OptionItem;
    const li = renderOption(item, opts(), 'sp');
    expect(li.querySelector('b')?.textContent).toBe('Bold');
    expect(li.querySelector('script')).toBeNull();
  });

  it('marks disabled options', () => {
    const item = items('<option disabled>A</option>')[0] as OptionItem;
    const li = renderOption(item, opts(), 'sp');
    expect(li.classList.contains('sp__item--disabled')).toBe(true);
    expect(li.getAttribute('aria-disabled')).toBe('true');
  });
});

describe('renderGroupLabel / renderDivider / buildItems', () => {
  it('renders a group header', () => {
    const model = items('<optgroup label="Fruits"><option>A</option></optgroup>');
    const label = model.find((i) => i.type === 'optgroup-label') as GroupLabelItem;
    const li = renderGroupLabel(label, opts());
    expect(li.classList.contains('sp__group')).toBe(true);
    expect(li.textContent).toBe('Fruits');
  });

  it('builds one li per model item in order', () => {
    const model = items('<option>A</option><optgroup label="G"><option>B</option></optgroup>');
    const lis = buildItems(model, opts(), 'sp');
    expect(lis).toHaveLength(model.length);
    const classes = lis.map((li) => li.className.split(' ')[0]);
    expect(classes).toEqual(['sp__item', 'sp__divider', 'sp__group', 'sp__item']);
  });
});

describe('renderNoResults', () => {
  it('fills the query into the message', () => {
    const li = renderNoResults('xyz', opts());
    expect(li.textContent).toBe('No results matched "xyz"');
  });
});

describe('renderLabel', () => {
  it('shows the placeholder when nothing is selected', () => {
    const model = normalizeSource([{ text: 'A' }, { text: 'B' }], opts());
    const label = renderLabel(model, opts({ placeholder: 'Pick one' }), true);
    expect(label.isPlaceholder).toBe(true);
    expect(label.text).toBe('Pick one');
  });

  it('lists selected values joined by the separator', () => {
    const model = normalizeSource(
      [
        { text: 'A', selected: true },
        { text: 'B', selected: true },
      ],
      opts(),
    );
    const label = renderLabel(model, opts({ separator: ' / ' }), true);
    expect(label.text).toBe('A / B');
    expect(label.isPlaceholder).toBe(false);
  });

  it('static format always shows the placeholder', () => {
    const model = normalizeSource([{ text: 'A', selected: true }], opts());
    const label = renderLabel(
      model,
      opts({ selectedTextFormat: 'static', placeholder: 'Menu' }),
      false,
    );
    expect(label.text).toBe('Menu');
  });

  it('count format switches to the count above the threshold', () => {
    const model = normalizeSource(
      [{ text: 'A', selected: true }, { text: 'B', selected: true }, { text: 'C' }],
      opts(),
    );
    const label = renderLabel(
      model,
      opts({ selectedTextFormat: 'count', countThreshold: 1 }),
      true,
    );
    expect(label.text).toBe('2 of 3 selected');
  });

  it('count format lists values at or below the threshold', () => {
    const model = normalizeSource([{ text: 'A', selected: true }, { text: 'B' }], opts());
    const label = renderLabel(
      model,
      opts({ selectedTextFormat: 'count', countThreshold: 1 }),
      true,
    );
    expect(label.text).toBe('A');
  });

  it('prefers a per-option title over its text', () => {
    const model = normalizeSource([{ text: 'Long text', title: 'Short', selected: true }], opts());
    const label = renderLabel(model, opts(), false);
    expect(label.text).toBe('Short');
  });
});

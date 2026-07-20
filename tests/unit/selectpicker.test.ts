import { describe, expect, it, vi } from 'vitest';
import { Selectpicker } from '../../src/core/selectpicker';
import { EVENTS } from '../../src/core/types';
import type { ChangeDetail } from '../../src/core/types';

function make(html: string, multiple = false, options = {}) {
  const el = document.createElement('select');
  if (multiple) el.multiple = true;
  el.innerHTML = html;
  document.body.appendChild(el);
  return new Selectpicker(el, options);
}

describe('Selectpicker skeleton', () => {
  it('emits selectpicker:ready on a microtask after construction', async () => {
    const el = document.createElement('select');
    const ready = vi.fn();
    el.addEventListener(EVENTS.ready, ready);
    new Selectpicker(el);
    expect(ready).not.toHaveBeenCalled(); // deferred
    await Promise.resolve();
    expect(ready).toHaveBeenCalledTimes(1);
  });

  it('val() gets the current selection', () => {
    const sp = make('<option>A</option><option selected>B</option>');
    expect(sp.val()).toBe('B');
  });

  it('val(value) sets the selection, fires native change and selectpicker:change', () => {
    const sp = make('<option value="a">A</option><option value="b">B</option>');
    const native = vi.fn();
    const change = vi.fn();
    sp.element.addEventListener('change', native);
    sp.element.addEventListener(EVENTS.change, change);

    sp.val('b');

    expect(sp.val()).toBe('b');
    expect(native).toHaveBeenCalledTimes(1);
    expect(change).toHaveBeenCalledTimes(1);
    const event = change.mock.calls[0]?.[0] as CustomEvent<ChangeDetail>;
    expect(event.detail).toMatchObject({
      value: 'b',
      previousValue: 'a',
      clickedIndex: null,
      isSelected: null,
    });
  });

  it('does not emit change when the value is unchanged', () => {
    const sp = make('<option value="a" selected>A</option>');
    const change = vi.fn();
    sp.element.addEventListener(EVENTS.change, change);
    sp.val('a');
    expect(change).not.toHaveBeenCalled();
  });

  it('selectAll / deselectAll mutate a multiple select', () => {
    const sp = make('<option>A</option><option>B</option>', true);
    sp.selectAll();
    expect(sp.val()).toEqual(['A', 'B']);
    sp.deselectAll();
    expect(sp.val()).toEqual([]);
  });

  it('refresh rebuilds the model and emits refreshed', () => {
    const sp = make('<option>A</option>');
    const refreshed = vi.fn();
    sp.element.addEventListener(EVENTS.refreshed, refreshed);
    sp.element.insertAdjacentHTML('beforeend', '<option>B</option>');
    sp.refresh();
    expect(sp.items).toHaveLength(2);
    expect(refreshed).toHaveBeenCalledTimes(1);
  });

  it('render emits rendered', () => {
    const sp = make('<option>A</option>');
    const rendered = vi.fn();
    sp.element.addEventListener(EVENTS.rendered, rendered);
    sp.render();
    expect(rendered).toHaveBeenCalledTimes(1);
  });
});

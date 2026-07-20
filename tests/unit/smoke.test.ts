import { describe, expect, it } from 'vitest';
import { Selectpicker, VERSION, autoInit } from '../../src/index';

describe('entry', () => {
  it('exposes a version', () => {
    expect(typeof VERSION).toBe('string');
  });

  it('constructs an instance bound to its element with resolved options', () => {
    const el = document.createElement('select');
    el.innerHTML = '<option>A</option>';
    const sp = new Selectpicker(el, { liveSearch: true });
    expect(sp.element).toBe(el);
    expect(sp.options.liveSearch).toBe(true);
    expect(sp.options.separator).toBe(', '); // default merged in
  });

  it('auto-inits every select.selectpicker under a root', () => {
    const root = document.createElement('div');
    root.innerHTML = `
      <select class="selectpicker"></select>
      <select></select>
      <select class="selectpicker"></select>
    `;
    expect(autoInit(root)).toHaveLength(2);
  });
});

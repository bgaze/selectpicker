import { describe, expect, it } from 'vitest';
import { Selectpicker, VERSION, autoInit } from '../../src/index';

describe('entry', () => {
  it('exposes a version', () => {
    expect(typeof VERSION).toBe('string');
  });

  it('constructs an instance bound to its element', () => {
    const el = document.createElement('select');
    const sp = new Selectpicker(el, { a: 1 });
    expect(sp.element).toBe(el);
    expect(sp.options).toEqual({ a: 1 });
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

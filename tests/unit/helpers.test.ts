import { describe, expect, it, vi } from 'vitest';
import { classString, el, empty, escapeHtml, on, qsa, toggleClass } from '../../src/dom/helpers';

describe('classString', () => {
  it('joins arrays and drops falsy entries', () => {
    expect(classString(['a', false, 'b', null, undefined])).toBe('a b');
  });
  it('collapses whitespace in a string', () => {
    expect(classString('a   b')).toBe('a b');
  });
});

describe('el', () => {
  it('creates an element with class, text and attrs', () => {
    const node = el('button', {
      class: ['sp__toggle', false],
      text: 'Hi',
      attrs: { type: 'button', 'aria-expanded': false },
    });
    expect(node.tagName).toBe('BUTTON');
    expect(node.className).toBe('sp__toggle');
    expect(node.textContent).toBe('Hi');
    expect(node.getAttribute('type')).toBe('button');
    // false attribute is omitted
    expect(node.hasAttribute('aria-expanded')).toBe(false);
  });

  it('sets boolean-true attrs as empty string and dataset', () => {
    const node = el('div', { attrs: { hidden: true }, dataset: { index: '3' } });
    expect(node.getAttribute('hidden')).toBe('');
    expect(node.dataset.index).toBe('3');
  });

  it('appends children (nodes and strings)', () => {
    const child = el('span', { text: 'x' });
    const node = el('div', {}, [child, ' text']);
    expect(node.childNodes).toHaveLength(2);
    expect(node.textContent).toBe('x text');
  });

  it('wires listeners', () => {
    const handler = vi.fn();
    const node = el('button', { on: { click: handler } });
    node.dispatchEvent(new Event('click'));
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('sets raw html', () => {
    const node = el('div', { html: '<b>bold</b>' });
    expect(node.querySelector('b')?.textContent).toBe('bold');
  });
});

describe('toggleClass', () => {
  it('forces and reports presence', () => {
    const node = el('div');
    expect(toggleClass(node, 'x', true)).toBe(true);
    expect(node.classList.contains('x')).toBe(true);
    expect(toggleClass(node, 'x', false)).toBe(false);
  });
});

describe('empty', () => {
  it('removes all children', () => {
    const node = el('ul', {}, [el('li'), el('li')]);
    empty(node);
    expect(node.childNodes).toHaveLength(0);
  });
});

describe('on', () => {
  it('adds a listener and disposes it', () => {
    const node = el('button');
    const handler = vi.fn();
    const off = on(node, 'click', handler);
    node.dispatchEvent(new Event('click'));
    off();
    node.dispatchEvent(new Event('click'));
    expect(handler).toHaveBeenCalledTimes(1);
  });
});

describe('qsa', () => {
  it('returns a real array of matches', () => {
    const root = el('div', { html: '<span class="x"></span><span class="x"></span>' });
    const found = qsa(root, '.x');
    expect(Array.isArray(found)).toBe(true);
    expect(found).toHaveLength(2);
  });
});

describe('escapeHtml', () => {
  it('escapes HTML-significant characters', () => {
    expect(escapeHtml('<a href="x">&\'</a>')).toBe(
      '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;',
    );
  });
});

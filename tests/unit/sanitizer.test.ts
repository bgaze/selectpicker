import { describe, expect, it } from 'vitest';
import { allowedAttribute, sanitize } from '../../src/core/sanitizer';
import { DEFAULT_WHITELIST } from '../../src/core/defaults';

const wl = DEFAULT_WHITELIST;

function attrNode(name: string, value: string): Attr {
  const el = document.createElement('div');
  el.setAttribute(name, value);
  return el.getAttributeNode(name)!;
}

describe('sanitize', () => {
  it('returns empty/falsey input unchanged', () => {
    expect(sanitize('', wl)).toBe('');
  });

  it('keeps whitelisted tags and their allowed attributes', () => {
    const out = sanitize('<span class="x"><b>Hi</b></span>', wl);
    expect(out).toBe('<span class="x"><b>Hi</b></span>');
  });

  it('removes non-whitelisted elements', () => {
    const out = sanitize('<span>Ok</span><script>alert(1)</script>', wl);
    expect(out).not.toContain('script');
    expect(out).toContain('Ok');
  });

  it('strips disallowed attributes but keeps allowed ones', () => {
    const out = sanitize('<a href="/x" onclick="evil()" data-x="1">L</a>', wl);
    expect(out).toContain('href="/x"');
    expect(out).not.toContain('onclick');
    expect(out).not.toContain('data-x');
  });

  it('allows global aria-* attributes via the pattern', () => {
    const out = sanitize('<span aria-label="hi">x</span>', wl);
    expect(out).toContain('aria-label="hi"');
  });

  it('rejects javascript: URLs but keeps safe/relative ones', () => {
    expect(sanitize('<a href="javascript:alert(1)">x</a>', wl)).not.toContain('href');
    expect(sanitize('<a href="https://ex.com">x</a>', wl)).toContain('href="https://ex.com"');
    expect(sanitize('<a href="/local">x</a>', wl)).toContain('href="/local"');
    expect(sanitize('<a href="mailto:a@b.co">x</a>', wl)).toContain('href="mailto:a@b.co"');
  });

  it('allows whitelisted data: image URLs but rejects other data: URLs', () => {
    const img = 'data:image/png;base64,iVBORw0KGgo=';
    expect(sanitize(`<img src="${img}">`, wl)).toContain('src=');
    expect(sanitize('<img src="data:text/html;base64,PHN2Zz4=">', wl)).not.toContain('src=');
  });

  it('delegates entirely to a custom sanitizeFn', () => {
    const out = sanitize('<span>x</span><script>y</script>', wl, (nodes) => {
      for (const n of nodes) if (n.tagName === 'SCRIPT') n.remove();
    });
    expect(out).toContain('<span>x</span>');
    expect(out).not.toContain('script');
  });
});

describe('allowedAttribute', () => {
  const list = ['class', 'href', /^data-ok-/];

  it('allows a literally listed non-URI attribute', () => {
    expect(allowedAttribute(attrNode('class', 'x'), list)).toBe(true);
  });

  it('validates URI attribute values', () => {
    expect(allowedAttribute(attrNode('href', 'https://x.io'), list)).toBe(true);
    expect(allowedAttribute(attrNode('href', 'javascript:x'), list)).toBe(false);
  });

  it('allows attributes matching a RegExp entry', () => {
    expect(allowedAttribute(attrNode('data-ok-foo', '1'), list)).toBe(true);
    expect(allowedAttribute(attrNode('data-bad', '1'), list)).toBe(false);
  });
});

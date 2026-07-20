import { describe, expect, it } from 'vitest';
import {
  DEFAULTS,
  DEFAULT_PAGE_SIZE,
  DEFAULT_WHITELIST,
  resolveOptions,
} from '../../src/core/defaults';
import type { CountTextFn } from '../../src/core/types';

describe('DEFAULTS', () => {
  it('are neutral (no hard-coded Bootstrap/Glyphicon appearance)', () => {
    expect(DEFAULTS.iconBase).toBe('');
    expect(DEFAULTS.buttonClass).toBe('');
    expect(DEFAULTS.selectedTextFormat).toBe('values');
    expect(DEFAULTS.responsive).toBe('auto');
    expect(DEFAULTS.responsiveBreakpoint).toBe('768px');
    expect(DEFAULTS.virtualScroll).toBe(600);
    expect(DEFAULTS.selectOnTab).toBe(false);
    expect(DEFAULTS.sanitize).toBe(true);
  });

  it('default countText formats "n of total selected"', () => {
    expect((DEFAULTS.countText as CountTextFn)(2, 5)).toBe('2 of 5 selected');
  });

  it('default whiteList allows a safe subset with global aria-* pattern', () => {
    expect(DEFAULT_WHITELIST['a']).toContain('href');
    expect(DEFAULT_WHITELIST['img']).toContain('src');
    expect(DEFAULT_WHITELIST['script']).toBeUndefined();
    const global = DEFAULT_WHITELIST['*'] ?? [];
    expect(global.some((entry) => entry instanceof RegExp && entry.test('aria-label'))).toBe(true);
  });
});

describe('resolveOptions', () => {
  it('returns defaults when given nothing', () => {
    expect(resolveOptions()).toEqual(DEFAULTS);
  });

  it('overrides only the provided fields', () => {
    const resolved = resolveOptions({ liveSearch: true, separator: ' | ' });
    expect(resolved.liveSearch).toBe(true);
    expect(resolved.separator).toBe(' | ');
    expect(resolved.showContent).toBe(DEFAULTS.showContent);
  });

  it('fills source.pageSize with the default when omitted', () => {
    const resolved = resolveOptions({ source: { data: [] } });
    expect(resolved.source?.pageSize).toBe(DEFAULT_PAGE_SIZE);
  });

  it('keeps an explicit source.pageSize', () => {
    const resolved = resolveOptions({ source: { data: [], pageSize: 10 } });
    expect(resolved.source?.pageSize).toBe(10);
  });

  it('replaces whiteList wholesale (no deep merge)', () => {
    const custom = { '*': [], span: [] };
    expect(resolveOptions({ whiteList: custom }).whiteList).toBe(custom);
  });

  it('does not mutate DEFAULTS', () => {
    resolveOptions({ placeholder: 'x', source: { data: [] } });
    expect(DEFAULTS.placeholder).toBe('Nothing selected');
    expect(DEFAULTS.source).toBeNull();
  });
});

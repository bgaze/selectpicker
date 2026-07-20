import { describe, expect, it } from 'vitest';
import { parseDataset } from '../../src/core/attributes';

function select(attrs: Record<string, string>): HTMLSelectElement {
  const el = document.createElement('select');
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

describe('parseDataset', () => {
  it('coerces booleans (presence, "true", "false")', () => {
    expect(parseDataset(select({ 'data-live-search': '' })).liveSearch).toBe(true);
    expect(parseDataset(select({ 'data-actions-box': 'true' })).actionsBox).toBe(true);
    expect(parseDataset(select({ 'data-hide-disabled': 'false' })).hideDisabled).toBe(false);
  });

  it('coerces numbers', () => {
    expect(parseDataset(select({ 'data-max-options': '3' })).maxOptions).toBe(3);
    expect(parseDataset(select({ 'data-count-threshold': '2' })).countThreshold).toBe(2);
  });

  it('coerces loosely-typed union options', () => {
    expect(parseDataset(select({ 'data-size': '5' })).size).toBe(5);
    expect(parseDataset(select({ 'data-responsive': 'true' })).responsive).toBe(true);
    expect(parseDataset(select({ 'data-width': 'auto' })).width).toBe('auto');
  });

  it('keeps string options as strings', () => {
    expect(parseDataset(select({ 'data-placeholder': 'Pick one' })).placeholder).toBe('Pick one');
    expect(parseDataset(select({ 'data-separator': ' / ' })).separator).toBe(' / ');
  });

  it('ignores unrelated data attributes and returns only what is set', () => {
    const parsed = parseDataset(select({ 'data-foo': 'bar', 'data-live-search': 'true' }));
    expect(parsed).toEqual({ liveSearch: true });
  });

  it('does not accept sanitizer options via data attributes', () => {
    const parsed = parseDataset(select({ 'data-sanitize': 'false' }));
    expect('sanitize' in parsed).toBe(false);
  });
});

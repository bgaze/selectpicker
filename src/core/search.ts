/**
 * Live search: option matching (contains / startsWith / custom) with optional
 * accent-insensitive normalization, and model filtering that preserves group
 * headers for matched options and collapses dividers. Pure logic.
 */
import type { Item, OptionItem, ResolvedOptions } from './types';

/** Strip diacritics for accent-insensitive matching (é → e, ü → u, …). */
export function normalizeToBase(value: string): string {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Remove HTML tags from a display string so custom content is searchable as text. */
function stripTags(value: string): string {
  return value.replace(/<[^>]+>/g, '');
}

function prepare(value: string, normalize: boolean): string {
  return (normalize ? normalizeToBase(value) : value).toUpperCase();
}

/** The searchable fields of an option, in priority order. */
function haystacks(item: OptionItem): string[] {
  const fields = [stripTags(item.display), item.subtext ?? '', item.tokens ?? ''];
  return fields.filter((f) => f !== '');
}

/** Whether an option matches the query under the configured strategy. */
export function matchOption(item: OptionItem, query: string, options: ResolvedOptions): boolean {
  if (!query) return true;
  const match = options.searchMatch;

  if (typeof match === 'function') {
    return haystacks(item).some((h) => match(h, query, item));
  }

  const q = prepare(query, options.searchNormalize);
  return haystacks(item).some((h) => {
    const hay = prepare(h, options.searchNormalize);
    return match === 'startsWith' ? hay.startsWith(q) : hay.includes(q);
  });
}

/** Collapse dividers: drop leading, trailing and back-to-back ones. */
function collapseDividers(items: Item[]): Item[] {
  const kept: Item[] = [];
  for (const item of items) {
    if (item.type === 'divider') {
      const prev = kept[kept.length - 1];
      if (!prev || prev.type === 'divider') continue;
    }
    kept.push(item);
  }
  while (kept.length && kept[kept.length - 1]!.type === 'divider') kept.pop();
  return kept;
}

/**
 * Filter the model to options matching `query`, keeping the group header of any
 * group with a match. Items keep their original `index` (click mapping relies on
 * it). An empty query returns the model unchanged.
 */
export function filterModel(model: Item[], query: string, options: ResolvedOptions): Item[] {
  if (!query) return model;

  const matchedGroups = new Set<number>();
  const matched = new Set<OptionItem>();
  for (const item of model) {
    if (item.type === 'option' && matchOption(item, query, options)) {
      matched.add(item);
      if (item.optId != null) matchedGroups.add(item.optId);
    }
  }

  const result: Item[] = [];
  for (const item of model) {
    if (item.type === 'option') {
      if (matched.has(item)) result.push(item);
    } else if (item.type === 'optgroup-label') {
      if (matchedGroups.has(item.optId)) result.push(item);
    } else {
      result.push(item);
    }
  }

  return collapseDividers(result);
}

/** Whether a filtered view contains any selectable option. */
export function hasResults(items: Item[]): boolean {
  return items.some((item) => item.type === 'option');
}

/**
 * Parse `data-*` attributes on the `<select>` into options, so a picker can be
 * configured declaratively (e.g. `data-live-search="true"`, `data-size="5"`).
 * For safety, the sanitizer options (`sanitize`, `whiteList`, `sanitizeFn`) and
 * complex/function options (`source`, `countText`, `searchMatch`, …) are not
 * accepted via data attributes — they must be passed in JavaScript.
 */
import type { Options } from './types';

/** Option keys (camelCase) readable from `data-*` (kebab-case) attributes. */
const DATA_KEYS: Array<keyof Options> = [
  'placeholder',
  'selectedTextFormat',
  'countThreshold',
  'separator',
  'showIcon',
  'showSubtext',
  'showContent',
  'showTick',
  'iconBase',
  'liveSearch',
  'searchPlaceholder',
  'searchNormalize',
  'noResultsText',
  'actionsBox',
  'selectAllText',
  'deselectAllText',
  'doneButton',
  'doneButtonText',
  'header',
  'allowClear',
  'size',
  'width',
  'container',
  'placement',
  'offset',
  'virtualScroll',
  'chunkSize',
  'maxOptions',
  'hideDisabled',
  'selectOnTab',
  'nativeMenu',
  'buttonClass',
  'responsive',
  'responsiveBreakpoint',
];

const BOOLEAN_KEYS = new Set<keyof Options>([
  'showIcon',
  'showSubtext',
  'showContent',
  'showTick',
  'liveSearch',
  'searchNormalize',
  'actionsBox',
  'doneButton',
  'allowClear',
  'hideDisabled',
  'selectOnTab',
  'nativeMenu',
]);

const NUMBER_KEYS = new Set<keyof Options>(['countThreshold', 'offset', 'chunkSize', 'maxOptions']);

/** Coerce a raw attribute string to boolean / number / union value. */
function coerce(key: keyof Options, raw: string): unknown {
  if (BOOLEAN_KEYS.has(key)) return raw === '' || raw === 'true';
  if (NUMBER_KEYS.has(key)) {
    const n = Number(raw);
    return Number.isNaN(n) ? raw : n;
  }
  // Loosely-typed union options (size, width, virtualScroll, responsive, …).
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  if (raw !== '' && !Number.isNaN(Number(raw))) return Number(raw);
  return raw;
}

/** Read configured `data-*` options off a `<select>`. */
export function parseDataset(select: HTMLSelectElement): Partial<Options> {
  const options: Record<string, unknown> = {};
  for (const key of DATA_KEYS) {
    const raw = select.dataset[key];
    if (raw !== undefined) options[key] = coerce(key, raw);
  }
  return options;
}

/**
 * Neutral defaults and option resolution. Visual defaults (icons, colors, chrome)
 * are the theme's job, not JS — nothing here hard-codes appearance.
 */
import type { CountTextFn, MaxOptionsTextFn, ResolvedOptions, WhiteList } from './types';

/** Matches any `aria-*` attribute. */
const ARIA_ATTRIBUTE_PATTERN = /^aria-[\w-]*$/i;

/**
 * Default sanitizer whitelist: a conservative set of formatting/text tags and
 * attributes safe to render from `data-content`. Re-authored from scratch.
 */
export const DEFAULT_WHITELIST: WhiteList = {
  '*': ['class', 'dir', 'id', 'lang', 'role', 'style', 'tabindex', ARIA_ATTRIBUTE_PATTERN],
  a: ['href', 'target', 'title', 'rel'],
  img: ['src', 'srcset', 'alt', 'title', 'width', 'height'],
  b: [],
  br: [],
  code: [],
  div: [],
  em: [],
  h1: [],
  h2: [],
  h3: [],
  h4: [],
  h5: [],
  h6: [],
  hr: [],
  i: [],
  li: [],
  ol: [],
  p: [],
  pre: [],
  s: [],
  small: [],
  span: [],
  strong: [],
  sub: [],
  sup: [],
  u: [],
  ul: [],
};

const defaultCountText: CountTextFn = (selected, total) => `${selected} of ${total} selected`;

const defaultMaxOptionsText: MaxOptionsTextFn = (maxAll, maxGroup) => [
  `Limit reached (${maxAll} ${maxAll === 1 ? 'item' : 'items'} max)`,
  `Group limit reached (${maxGroup} ${maxGroup === 1 ? 'item' : 'items'} max)`,
];

/** The resolved default option set. User options are merged over this. */
export const DEFAULTS: ResolvedOptions = {
  // Label / selection summary
  placeholder: 'Nothing selected',
  selectedTextFormat: 'values',
  countThreshold: 1,
  countText: defaultCountText,
  separator: ', ',
  showIcon: true,
  showSubtext: false,
  showContent: true,
  showTick: false,
  iconBase: '',

  // Live search
  liveSearch: false,
  searchPlaceholder: null,
  searchNormalize: false,
  searchMatch: 'contains',
  noResultsText: 'No results matched {0}',

  // Actions / chrome
  actionsBox: false,
  selectAllText: 'Select all',
  deselectAllText: 'Deselect all',
  doneButton: false,
  doneButtonText: 'Close',
  header: false,
  allowClear: false,

  // Sizing & positioning
  size: 'auto',
  width: false,
  container: false,
  placement: 'bottom-start',
  offset: 4,
  viewportPadding: 0,
  virtualScroll: 600,
  chunkSize: 40,

  // Multiple / limits
  maxOptions: false,
  maxOptionsText: defaultMaxOptionsText,
  hideDisabled: false,

  // Behaviour
  selectOnTab: false,
  nativeMenu: false,
  buttonClass: '',

  // Responsive sheet
  responsive: 'auto',
  responsiveBreakpoint: '768px',

  // Data source
  source: null,

  // Sanitizer
  sanitize: true,
  whiteList: DEFAULT_WHITELIST,
  sanitizeFn: null,
};

/** Default `source.pageSize` when a source is provided without one. */
export const DEFAULT_PAGE_SIZE = 40;

/**
 * Merge user options over {@link DEFAULTS} into a fully-resolved set.
 * Flat, explicit merge — no deep/cascading behaviour (e.g. `whiteList` is
 * replaced wholesale when provided, never deep-merged).
 */
export function resolveOptions(options: Partial<ResolvedOptions> = {}): ResolvedOptions {
  const resolved: ResolvedOptions = { ...DEFAULTS, ...options };

  if (resolved.source) {
    resolved.source = {
      ...resolved.source,
      pageSize: resolved.source.pageSize ?? DEFAULT_PAGE_SIZE,
    };
  }

  return resolved;
}

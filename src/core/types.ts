/**
 * Public type surface for @bgaze/selectpicker — the SSOT for options, events and
 * the internal data model. Designed fresh (no legacy compatibility): legacy option
 * names are rationalized for coherence (see README / architecture.md §4).
 */

/* -------------------------------------------------------------------------- */
/* Options                                                                    */
/* -------------------------------------------------------------------------- */

/** How the button label summarizes the current selection (multiple selects). */
export type SelectedTextFormat = 'values' | 'count' | 'static';

/** Menu placement relative to the toggle. Vertical flip is automatic. */
export type Placement = 'bottom-start' | 'bottom-end' | 'top-start' | 'top-end';

/** Responsive behaviour: `'auto'` uses the sheet below the breakpoint. */
export type Responsive = 'auto' | boolean;

/** Live-search matching strategy, or a custom predicate. */
export type SearchMatch = 'contains' | 'startsWith' | SearchMatchFn;

/** Custom search predicate: return `true` when `item` matches `query`. */
export type SearchMatchFn = (haystack: string, query: string, item: OptionItem) => boolean;

/** Reserved viewport padding (keeps the menu clear of fixed chrome). */
export type ViewportPadding = number | [top: number, right: number, bottom: number, left: number];

/** `countText(selected, total)` → the count label string. */
export type CountTextFn = (selected: number, total: number) => string;

/**
 * `maxOptionsText`: message shown when a selection is blocked by a limit.
 * A string is used for both scopes; a tuple/function distinguishes the whole
 * select (`[0]`) from a single optgroup (`[1]`). `{n}` is replaced by the limit.
 */
export type MaxOptionsText = string | [all: string, group: string] | MaxOptionsTextFn;
export type MaxOptionsTextFn = (maxAll: number, maxGroup: number) => [all: string, group: string];

/** A raw data item for the `source` provider (ajax-like / array data). */
export interface SourceItem {
  value?: string;
  text?: string;
  subtext?: string;
  icon?: string;
  content?: string;
  tokens?: string;
  title?: string;
  divider?: boolean;
  disabled?: boolean;
  hidden?: boolean;
  selected?: boolean;
  className?: string;
  /** Nested items make this an optgroup (its label comes from `text`). */
  children?: SourceItem[];
  /** Per-optgroup selection cap. */
  maxOptions?: number;
}

/** Callback the `source` functions invoke with a page of results. */
export type SourceCallback = (items: SourceItem[], hasMore?: boolean, totalItems?: number) => void;

/** A data provider: an array, or a function called `(callback, page, query)`. */
export type SourceProvider =
  SourceItem[] | ((this: unknown, callback: SourceCallback, page: number, query: string) => void);

/** Remote/array data source with optional server-side search + pagination. */
export interface Source {
  data?: SourceProvider;
  search?: SourceProvider;
  pageSize?: number;
}

/** Sanitizer whitelist: tag name → allowed attribute names and/or patterns. */
export type WhiteList = Record<string, Array<string | RegExp>>;

/** Custom sanitizer: mutate/clean the given nodes in place. */
export type SanitizeFn = (nodes: Element[]) => void;

/**
 * All Selectpicker options. Every field is optional; unset fields fall back to
 * {@link Defaults}. Visual defaults (icons, colors) live in the theme CSS, not here.
 */
export interface Options {
  /* Label / selection summary */
  placeholder?: string;
  selectedTextFormat?: SelectedTextFormat;
  /** For `'count'`: show the count once more than this many are selected. */
  countThreshold?: number;
  countText?: string | CountTextFn;
  separator?: string;
  showIcon?: boolean;
  showSubtext?: boolean;
  showContent?: boolean;
  showTick?: boolean;
  /** Class prefix prepended to each option's `data-icon` (e.g. `'bi'`). */
  iconBase?: string;

  /* Live search */
  liveSearch?: boolean;
  searchPlaceholder?: string | null;
  searchNormalize?: boolean;
  searchMatch?: SearchMatch;
  noResultsText?: string;

  /* Actions / chrome */
  actionsBox?: boolean;
  selectAllText?: string;
  deselectAllText?: string;
  doneButton?: boolean;
  doneButtonText?: string;
  header?: string | false;
  allowClear?: boolean;

  /* Sizing & positioning */
  size?: 'auto' | number | false;
  width?: 'auto' | 'fit' | (string & {}) | false;
  container?: string | HTMLElement | false;
  placement?: Placement;
  offset?: number;
  viewportPadding?: ViewportPadding;
  virtualScroll?: boolean | number;
  chunkSize?: number;

  /* Multiple / limits */
  maxOptions?: number | false;
  maxOptionsText?: MaxOptionsText;
  hideDisabled?: boolean;

  /* Behaviour */
  selectOnTab?: boolean;
  /** Hand off to the native OS `<select>` (loses the custom UI). */
  nativeMenu?: boolean;
  /** Extra class(es) added to the toggle button. */
  buttonClass?: string;

  /* Responsive sheet (mobile) */
  responsive?: Responsive;
  responsiveBreakpoint?: string;

  /* Data source */
  source?: Source;

  /* Sanitizer */
  sanitize?: boolean;
  whiteList?: WhiteList;
  sanitizeFn?: SanitizeFn | null;
}

/** Fully-resolved options: every field present (options merged over defaults). */
export type ResolvedOptions = Required<Omit<Options, 'source' | 'sanitizeFn' | 'header'>> & {
  source: Source | null;
  sanitizeFn: SanitizeFn | null;
  header: string | false;
};

/* -------------------------------------------------------------------------- */
/* Internal data model (normalized from <select> or `source`)                 */
/* -------------------------------------------------------------------------- */

export type ItemType = 'option' | 'divider' | 'optgroup-label';

interface ItemBase {
  type: ItemType;
  /** Position in the flat, ordered model. */
  index: number;
}

/** A selectable option (from `<option>` or a source item). */
export interface OptionItem extends ItemBase {
  type: 'option';
  value: string;
  text: string;
  /** The string used for the rendered label, width estimation and search. */
  display: string;
  title: string | null;
  subtext: string | null;
  icon: string | null;
  /** Raw custom HTML (`data-content`); sanitized before insertion. */
  content: string | null;
  /** Extra search keywords (`data-tokens`). */
  tokens: string | null;
  className: string | null;
  inlineStyle: string | null;
  disabled: boolean;
  selected: boolean;
  /** Owning optgroup id, or `null` when top-level. */
  optId: number | null;
  /** Back-reference to the real `<option>`, when DOM-backed. */
  element: HTMLOptionElement | null;
}

/** An optgroup header row. */
export interface GroupLabelItem extends ItemBase {
  type: 'optgroup-label';
  optId: number;
  display: string;
  subtext: string | null;
  icon: string | null;
  className: string | null;
  disabled: boolean;
  maxOptions: number | false;
}

/** A visual separator row. */
export interface DividerItem extends ItemBase {
  type: 'divider';
  optId: number | null;
}

export type Item = OptionItem | GroupLabelItem | DividerItem;

/* -------------------------------------------------------------------------- */
/* Events                                                                      */
/* -------------------------------------------------------------------------- */

/** Namespaced CustomEvent types emitted on the original `<select>`. */
export const EVENTS = {
  show: 'selectpicker:show',
  shown: 'selectpicker:shown',
  hide: 'selectpicker:hide',
  hidden: 'selectpicker:hidden',
  change: 'selectpicker:change',
  rendered: 'selectpicker:rendered',
  refreshed: 'selectpicker:refreshed',
  ready: 'selectpicker:ready',
  fetched: 'selectpicker:fetched',
  maxReached: 'selectpicker:maxReached',
} as const;

export type EventName = (typeof EVENTS)[keyof typeof EVENTS];

/** `selectpicker:change` payload. Click fields are `null` for programmatic changes. */
export interface ChangeDetail {
  value: string | string[] | null;
  previousValue: string | string[] | null;
  clickedIndex: number | null;
  isSelected: boolean | null;
}

/** `selectpicker:maxReached` payload. */
export interface MaxReachedDetail {
  scope: 'all' | 'group';
  max: number;
  optId: number | null;
}

/** Value passed to a scalar/array-returning selection getter. */
export type SelectionValue = string | string[] | null;

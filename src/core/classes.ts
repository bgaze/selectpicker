/**
 * The single, stable set of class names emitted by the JS — frozen in §3.2.
 * Theme-agnostic (no framework-version sniffing): themes style these classes via
 * SCSS `$sp-*` variables. BEM-ish: `sp` block, `__` elements, `--` state modifiers.
 */
export const CLASS = {
  // Root + states
  wrapper: 'sp',
  open: 'sp--open',
  multiple: 'sp--multiple',
  showTick: 'sp--show-tick',
  disabled: 'sp--disabled',
  focus: 'sp--focus',
  sheet: 'sp--sheet',
  placeholder: 'sp--placeholder',
  loading: 'sp--loading',
  nativeMenu: 'sp--native-menu',
  hasValue: 'sp--has-value',

  // The original <select>, kept for form submission, visually hidden.
  native: 'sp__native',

  // Toggle button
  toggle: 'sp__toggle',
  label: 'sp__label',
  caret: 'sp__caret',
  clear: 'sp__clear',

  // Menu (dropdown or sheet panel)
  menu: 'sp__menu',
  header: 'sp__header',
  headerClose: 'sp__header-close',
  search: 'sp__search',
  searchInput: 'sp__search-input',
  actions: 'sp__actions',
  action: 'sp__action',
  actionSelectAll: 'sp__action--all',
  actionDeselectAll: 'sp__action--none',
  inner: 'sp__inner',
  list: 'sp__list',
  done: 'sp__done',
  doneButton: 'sp__done-button',

  // List items
  item: 'sp__item',
  itemSelected: 'sp__item--selected',
  itemActive: 'sp__item--active',
  itemDisabled: 'sp__item--disabled',
  option: 'sp__option',
  tick: 'sp__tick',
  icon: 'sp__icon',
  subtext: 'sp__subtext',
  group: 'sp__group',
  groupLabel: 'sp__group-label',
  divider: 'sp__divider',
  noResults: 'sp__no-results',
  notify: 'sp__notify',

  // Sheet
  backdrop: 'sp__backdrop',
} as const;

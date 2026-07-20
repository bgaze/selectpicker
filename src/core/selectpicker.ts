/**
 * The Selectpicker class — constructor, DOM scaffold, public API and wiring.
 *
 * Owns the generated UI (toggle + menu chrome), delegates positioning/open/close
 * to the dropdown engine (§2.3), renders via render.ts, and filters via search.ts.
 * Keyboard navigation, sheet mode and source/pagination are layered in next.
 */
import { parseDataset } from './attributes';
import { CLASS } from './classes';
import { normalizeSelect, normalizeSource } from './data';
import { resolveOptions } from './defaults';
import { emit } from './events';
import { DropdownEngine } from './positioning';
import {
  renderDivider,
  renderGroupLabel,
  renderLabel,
  renderNoResults,
  renderOption,
} from './render';
import { TypeAheadBuffer, matchTypeAhead, moveActive, navigablePositions } from './keyboard';
import { filterModel, hasResults } from './search';
import { SourceController } from './source';
import { buildPositionTable, computeWindow, isVirtual } from './view';
import {
  deselectAll,
  getSelectedItems,
  getValue,
  isMultiple,
  selectAll,
  setValue,
  toggleAt,
} from './state';
import { EVENTS } from './types';
import type {
  ChangeDetail,
  GroupLabelItem,
  Item,
  MaxReachedDetail,
  OptionItem,
  Options,
  ResolvedOptions,
  SelectionValue,
} from './types';
import { el, empty, on } from '../dom/helpers';

let instanceCounter = 0;

export class Selectpicker {
  readonly element: HTMLSelectElement;

  private opts: ResolvedOptions;
  private model: Item[];
  private multipleFlag: boolean;
  private idPrefix: string;

  // Generated DOM
  private wrapper!: HTMLElement;
  private toggleBtn!: HTMLButtonElement;
  private labelEl!: HTMLElement;
  private menu!: HTMLElement;
  private inner!: HTMLElement;
  private list!: HTMLUListElement;
  private searchInput: HTMLInputElement | null = null;
  private engine!: DropdownEngine;

  // View state
  private viewItems: Item[] = [];
  private liByIndex = new Map<number, HTMLLIElement>();
  private query = '';
  /** Active (highlighted) position within `viewItems`, or -1 for none. */
  private activePos = -1;
  private typeAhead = new TypeAheadBuffer();

  // Virtual scroll
  private itemSizes: { option: number; group: number; divider: number } | null = null;
  private scrollRaf: number | null = null;

  // Data source (ajax)
  private sourceCtl: SourceController | null = null;
  /** Selected values tracked across source fetches (source options have no `<option>`). */
  private selectedValues = new Set<string>();

  private clearBtn: HTMLElement | null = null;
  private notifyTimer: ReturnType<typeof setTimeout> | null = null;
  private disposers: Array<() => void> = [];
  private applyingChange = false;
  private destroyed = false;

  constructor(element: HTMLSelectElement, options: Options = {}) {
    this.element = element;
    // Explicit options win over declarative data-* attributes.
    this.opts = resolveOptions({ ...parseDataset(element), ...options });
    this.multipleFlag = isMultiple(element);
    this.model = normalizeSelect(element, this.opts);
    this.viewItems = this.model;
    this.idPrefix = element.id ? `${element.id}-sp` : `sp-${(instanceCounter += 1)}`;

    this.mount();
    this.render();

    if (this.opts.source) {
      this.sourceCtl = new SourceController(this.opts.source);
      this.loadSource('');
    }

    queueMicrotask(() => {
      if (!this.destroyed) emit(this.element, EVENTS.ready);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Accessors                                                           */
  /* ------------------------------------------------------------------ */

  get options(): Readonly<ResolvedOptions> {
    return this.opts;
  }

  get multiple(): boolean {
    return this.multipleFlag;
  }

  get items(): readonly Item[] {
    return this.model;
  }

  /** The generated wrapper element (for tests / advanced integration). */
  get el(): HTMLElement {
    return this.wrapper;
  }

  get isOpen(): boolean {
    return this.engine.isOpen;
  }

  /** Currently selected option items (excludes disabled when `hideDisabled`). */
  get selectedItems(): OptionItem[] {
    return getSelectedItems(this.model, this.opts.hideDisabled);
  }

  /* ------------------------------------------------------------------ */
  /* Mounting                                                            */
  /* ------------------------------------------------------------------ */

  private mount(): void {
    const select = this.element;

    this.wrapper = el('div', {
      class: [
        CLASS.wrapper,
        this.multipleFlag && CLASS.multiple,
        this.opts.showTick && CLASS.showTick,
      ],
    });
    select.parentNode?.insertBefore(this.wrapper, select);

    select.classList.add(CLASS.native);
    if (this.opts.nativeMenu) {
      // Hand off to the native OS select: keep it interactive, overlaid on the toggle.
      this.wrapper.classList.add(CLASS.nativeMenu);
    } else {
      // Keep the native select for form submission; take it out of the a11y tree.
      select.setAttribute('tabindex', '-1');
      select.setAttribute('aria-hidden', 'true');
    }
    this.wrapper.appendChild(select);

    this.buildToggle();
    this.buildMenu();
    this.wrapper.append(this.toggleBtn, this.menu);
    if (this.clearBtn) this.wrapper.appendChild(this.clearBtn);

    this.engine = new DropdownEngine({
      wrapper: this.wrapper,
      reference: this.toggleBtn,
      floating: this.menu,
      inner: this.inner,
      options: this.opts,
      callbacks: {
        beforeOpen: () =>
          !emit(this.element, EVENTS.show, undefined, { cancelable: true }).defaultPrevented,
        onOpen: () => this.onBeforeOpen(),
        onOpened: () => this.onOpened(),
        beforeClose: () =>
          !emit(this.element, EVENTS.hide, undefined, { cancelable: true }).defaultPrevented,
        onClosed: () => this.onClosed(),
      },
    });

    if (this.opts.nativeMenu) {
      // The OS menu drives selection; mirror its changes into our label.
      this.disposers.push(
        on(this.element, 'change', () => {
          this.syncModelFromDom();
          this.renderLabelOnly();
        }),
      );
    }

    this.disposers.push(
      on(this.toggleBtn, 'click', () => {
        if (!this.toggleBtn.disabled && !this.opts.nativeMenu) this.engine.toggle();
      }),
      on(this.list, 'click', (event) => this.onListClick(event)),
      // Bound to both so nav works when focus is on the toggle (closed) or inside
      // the menu (open) — the menu moves to <body> in sheet mode, its listener with it.
      on(this.toggleBtn, 'keydown', (event) => this.onKeyDown(event as KeyboardEvent)),
      on(this.menu, 'keydown', (event) => this.onKeyDown(event as KeyboardEvent)),
      on(this.inner, 'scroll', () => this.onScroll()),
    );
  }

  private buildToggle(): void {
    const select = this.element;
    this.labelEl = el('span', { class: CLASS.label });
    this.toggleBtn = el('button', {
      class: [CLASS.toggle, this.opts.buttonClass || false],
      attrs: {
        type: 'button',
        role: 'combobox',
        'aria-haspopup': 'listbox',
        'aria-expanded': 'false',
        'aria-controls': `${this.idPrefix}-menu`,
        disabled: select.disabled ? true : null,
      },
    });
    this.toggleBtn.append(
      this.labelEl,
      el('span', { class: CLASS.caret, attrs: { 'aria-hidden': true } }),
    );

    if (this.opts.allowClear) {
      // Sibling of the toggle (not nested — a button cannot contain a button).
      this.clearBtn = el('button', {
        class: CLASS.clear,
        attrs: { type: 'button', 'aria-label': 'Clear', tabindex: '-1' },
      });
      this.disposers.push(
        on(this.clearBtn, 'click', (event) => {
          event.stopPropagation();
          if (this.multipleFlag) this.deselectAll();
          else this.val(null);
        }),
      );
    }
  }

  private buildMenu(): void {
    this.list = el('ul', {
      class: CLASS.list,
      attrs: { role: 'listbox', 'aria-multiselectable': this.multipleFlag ? 'true' : null },
    });
    this.inner = el('div', { class: CLASS.inner }, [this.list]);

    this.menu = el('div', {
      class: CLASS.menu,
      attrs: { id: `${this.idPrefix}-menu`, tabindex: '-1' },
    });

    if (this.opts.header) this.menu.append(this.buildHeader(this.opts.header));
    if (this.opts.liveSearch) this.menu.append(this.buildSearch());
    if (this.opts.actionsBox && this.multipleFlag) this.menu.append(this.buildActions());
    this.menu.append(this.inner);
    if (this.opts.doneButton && this.multipleFlag) this.menu.append(this.buildDone());

    this.menu.style.display = 'none';
  }

  private buildHeader(text: string): HTMLElement {
    const close = el('button', {
      class: CLASS.headerClose,
      attrs: { type: 'button', 'aria-label': 'Close' },
    });
    this.disposers.push(on(close, 'click', () => this.hide()));
    return el('div', { class: CLASS.header }, [el('span', { text }), close]);
  }

  private buildSearch(): HTMLElement {
    this.searchInput = el('input', {
      class: CLASS.searchInput,
      attrs: {
        type: 'search',
        autocomplete: 'off',
        autocapitalize: 'off',
        spellcheck: false,
        role: 'searchbox',
        'aria-label': 'Search',
        placeholder: this.opts.searchPlaceholder ?? null,
      },
    });
    this.disposers.push(on(this.searchInput, 'input', () => this.onSearchInput()));
    return el('div', { class: CLASS.search }, [this.searchInput]);
  }

  private buildActions(): HTMLElement {
    const selectAllBtn = el('button', {
      class: [CLASS.action, CLASS.actionSelectAll],
      attrs: { type: 'button' },
      text: this.opts.selectAllText,
    });
    const deselectAllBtn = el('button', {
      class: [CLASS.action, CLASS.actionDeselectAll],
      attrs: { type: 'button' },
      text: this.opts.deselectAllText,
    });
    this.disposers.push(
      on(selectAllBtn, 'click', () => this.selectAllVisible()),
      on(deselectAllBtn, 'click', () => this.deselectAll()),
    );
    return el('div', { class: CLASS.actions }, [selectAllBtn, deselectAllBtn]);
  }

  private buildDone(): HTMLElement {
    const done = el('button', {
      class: CLASS.doneButton,
      attrs: { type: 'button' },
      text: this.opts.doneButtonText,
    });
    this.disposers.push(on(done, 'click', () => this.hide()));
    return el('div', { class: CLASS.done }, [done]);
  }

  /* ------------------------------------------------------------------ */
  /* Open / close lifecycle hooks                                        */
  /* ------------------------------------------------------------------ */

  private onBeforeOpen(): void {
    // Fresh search on each open.
    if (this.query) this.resetSearch();
  }

  private onOpened(): void {
    // The menu is now laid out: measure rows and window the list if virtual.
    if (this.isVirtualView && !this.itemSizes) {
      this.measureSizes();
      if (this.itemSizes) this.renderList();
    }
    if (this.searchInput) this.searchInput.focus();
    else this.menu.focus();
    emit(this.element, EVENTS.shown);
  }

  private onClosed(): void {
    emit(this.element, EVENTS.hidden);
  }

  /* ------------------------------------------------------------------ */
  /* Interaction                                                         */
  /* ------------------------------------------------------------------ */

  private onListClick(event: Event): void {
    const li = (event.target as Element).closest(`.${CLASS.item}`);
    if (!li) return;
    this.activateIndex(Number((li as HTMLElement).dataset.index));
  }

  /** Toggle the option at a model index and, for single selects, close. */
  private activateIndex(index: number): void {
    const item = this.optionAt(index);
    if (!item || item.disabled) return;

    const willSelect = !item.selected;
    if (this.multipleFlag && willSelect && this.isBlockedByMax(item)) return;

    this.applyChange(() => toggleAt(this.model, index, this.multipleFlag), index, willSelect);

    if (!this.multipleFlag) {
      this.engine.close();
      this.toggleBtn.focus();
    }
  }

  /** Whether selecting `item` would exceed the total or its group's limit. */
  private isBlockedByMax(item: OptionItem): boolean {
    const max = this.opts.maxOptions;
    if (max !== false && this.selectedCount() >= max) {
      this.notifyMax('all', max, null);
      return true;
    }
    if (item.optId != null) {
      const groupMax = this.groupMax(item.optId);
      if (groupMax !== false && this.groupSelectedCount(item.optId) >= groupMax) {
        this.notifyMax('group', groupMax, item.optId);
        return true;
      }
    }
    return false;
  }

  private selectedCount(): number {
    return this.model.reduce((n, i) => (i.type === 'option' && i.selected ? n + 1 : n), 0);
  }

  private groupSelectedCount(optId: number): number {
    return this.model.reduce(
      (n, i) => (i.type === 'option' && i.optId === optId && i.selected ? n + 1 : n),
      0,
    );
  }

  private groupMax(optId: number): number | false {
    const group = this.model.find(
      (i): i is GroupLabelItem => i.type === 'optgroup-label' && i.optId === optId,
    );
    return group ? group.maxOptions : false;
  }

  private notifyMax(scope: 'all' | 'group', max: number, optId: number | null): void {
    emit<MaxReachedDetail>(this.element, EVENTS.maxReached, { scope, max, optId });
    this.showNotify(this.maxOptionsMessage(scope, max));
  }

  private maxOptionsMessage(scope: 'all' | 'group', max: number): string {
    const text = this.opts.maxOptionsText;
    let all: string;
    let group: string;
    if (typeof text === 'function') {
      [all, group] = text(max, max);
    } else if (Array.isArray(text)) {
      [all, group] = text;
    } else {
      all = group = text;
    }
    return (scope === 'all' ? all : group).replace('{n}', String(max));
  }

  private showNotify(message: string): void {
    if (this.notifyTimer) clearTimeout(this.notifyTimer);
    let notify = this.menu.querySelector<HTMLElement>(`.${CLASS.notify}`);
    if (!notify) {
      notify = el('div', { class: CLASS.notify, attrs: { role: 'status', 'aria-live': 'polite' } });
      this.menu.insertBefore(notify, this.menu.firstChild);
    }
    notify.textContent = message;
    this.notifyTimer = setTimeout(() => notify?.remove(), 2000);
  }

  /** Refresh cached selection flags from the live `<option>` elements. */
  private syncModelFromDom(): void {
    for (const item of this.model) {
      if (item.type === 'option' && item.element) item.selected = item.element.selected;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Data source (ajax)                                                  */
  /* ------------------------------------------------------------------ */

  private loadSource(query: string): void {
    if (!this.sourceCtl) return;
    this.wrapper.classList.add(CLASS.loading);
    this.sourceCtl.load(query, () => this.onSourceLoaded());
  }

  private onSourceLoaded(): void {
    this.wrapper.classList.remove(CLASS.loading);
    this.rebuildModelFromSource();
    this.inner.scrollTop = 0;
    this.render();
    emit(this.element, EVENTS.fetched);
  }

  private onSourceMore(): void {
    const prevScroll = this.inner.scrollTop;
    this.rebuildModelFromSource();
    this.renderList();
    this.inner.scrollTop = prevScroll;
    emit(this.element, EVENTS.fetched);
  }

  /** Rebuild the model from accumulated source items, preserving selection. */
  private rebuildModelFromSource(): void {
    this.model = normalizeSource(this.sourceCtl!.items, this.opts);
    // Absorb source-declared selection, then apply the tracked set.
    for (const item of this.model) {
      if (item.type === 'option' && item.selected) this.selectedValues.add(item.value);
    }
    for (const item of this.model) {
      if (item.type === 'option') item.selected = this.selectedValues.has(item.value);
    }
    this.viewItems = this.model;
  }

  /**
   * Mirror source selection into tracked values and synthesized `<option>`s, so
   * `select.value` and form submission stay correct (source options have no DOM node).
   */
  private syncSourceSelection(): void {
    this.selectedValues = new Set(
      this.model
        .filter((i): i is OptionItem => i.type === 'option' && i.selected)
        .map((i) => i.value),
    );
    for (const stale of this.element.querySelectorAll('option[data-sp-synth]')) stale.remove();
    for (const value of this.selectedValues) {
      const item = this.model.find(
        (i): i is OptionItem => i.type === 'option' && i.value === value,
      );
      const option = document.createElement('option');
      option.value = value;
      option.selected = true;
      option.textContent = item?.text ?? value;
      option.setAttribute('data-sp-synth', '');
      this.element.appendChild(option);
    }
  }

  private onKeyDown(event: KeyboardEvent): void {
    const { key } = event;
    const inSearch = event.target === this.searchInput;

    if (!this.engine.isOpen) {
      if (key === 'ArrowDown' || key === 'ArrowUp') {
        event.preventDefault();
        this.show();
        this.moveActiveBy(key === 'ArrowUp' ? 'up' : 'down');
      } else if (key === 'Enter' || key === ' ') {
        event.preventDefault();
        this.show();
      }
      return;
    }

    switch (key) {
      case 'ArrowDown':
        event.preventDefault();
        this.moveActiveBy('down');
        break;
      case 'ArrowUp':
        event.preventDefault();
        this.moveActiveBy('up');
        break;
      case 'Home':
        if (!inSearch) {
          event.preventDefault();
          this.moveActiveBy('home');
        }
        break;
      case 'End':
        if (!inSearch) {
          event.preventDefault();
          this.moveActiveBy('end');
        }
        break;
      case 'Enter':
        event.preventDefault();
        this.activateActive();
        break;
      case ' ':
        if (!inSearch) {
          event.preventDefault();
          this.activateActive();
        }
        break;
      case 'Tab':
        // In sheet mode the engine traps focus; leave Tab to it.
        if (this.engine.isSheet) break;
        if (this.opts.selectOnTab) {
          event.preventDefault();
          this.activateActive();
        }
        this.hide();
        break;
      case 'Escape':
        // Handled by the engine's own dismiss listener.
        break;
      default:
        if (!inSearch && key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
          const buffer = this.typeAhead.push(key);
          const pos = matchTypeAhead(
            this.viewItems,
            buffer,
            this.activePos,
            this.opts.searchNormalize,
          );
          if (pos >= 0) this.setActive(pos);
        }
    }
  }

  private moveActiveBy(direction: 'up' | 'down' | 'home' | 'end'): void {
    const next = moveActive(navigablePositions(this.viewItems), this.activePos, direction);
    this.setActive(next);
  }

  private activateActive(): void {
    if (this.activePos < 0) return;
    const item = this.viewItems[this.activePos];
    if (item && item.type === 'option') this.activateIndex(item.index);
  }

  /** Highlight the option at `pos` within the current view (or clear when -1). */
  private setActive(pos: number): void {
    if (this.activePos >= 0) {
      const prev = this.viewItems[this.activePos];
      if (prev && prev.type === 'option') {
        this.liByIndex.get(prev.index)?.classList.remove(CLASS.itemActive);
      }
    }

    this.activePos = pos;
    const host = this.searchInput ?? this.menu;

    if (pos >= 0) {
      const item = this.viewItems[pos];
      if (item && item.type === 'option') {
        const li = this.liByIndex.get(item.index);
        if (li) {
          li.classList.add(CLASS.itemActive);
          host.setAttribute('aria-activedescendant', li.id);
          li.scrollIntoView({ block: 'nearest' });
          return;
        }
      }
    }
    host.removeAttribute('aria-activedescendant');
  }

  private onSearchInput(): void {
    this.query = this.searchInput?.value ?? '';
    this.inner.scrollTop = 0;

    // Server-side search: delegate to the source; the response rebuilds the view.
    if (this.sourceCtl && this.opts.source?.search) {
      this.loadSource(this.query);
      return;
    }

    this.viewItems = filterModel(this.model, this.query, this.opts);
    this.renderList();
    this.engine.update();
  }

  private resetSearch(): void {
    this.query = '';
    if (this.searchInput) this.searchInput.value = '';
    this.viewItems = this.model;
    this.renderList();
  }

  private optionAt(index: number): OptionItem | undefined {
    return this.model.find((i): i is OptionItem => i.type === 'option' && i.index === index);
  }

  /* ------------------------------------------------------------------ */
  /* Selection API                                                       */
  /* ------------------------------------------------------------------ */

  val(): SelectionValue;
  val(value: SelectionValue): this;
  val(value?: SelectionValue): SelectionValue | this {
    if (arguments.length === 0) return getValue(this.model, this.multipleFlag);
    this.applyChange(() => setValue(this.model, value ?? null, this.multipleFlag), null, null);
    return this;
  }

  selectAll(): this {
    this.applyChange(() => selectAll(this.model), null, null);
    return this;
  }

  deselectAll(): this {
    this.applyChange(() => deselectAll(this.model), null, null);
    return this;
  }

  /** Select every option currently visible in the menu (respects an active search). */
  private selectAllVisible(): this {
    const visible = this.viewItems.filter(
      (i): i is OptionItem => i.type === 'option' && !i.disabled,
    );
    this.applyChange(
      () => {
        let changed = false;
        for (const item of visible) {
          if (!item.selected) {
            item.selected = true;
            if (item.element) item.element.selected = true;
            changed = true;
          }
        }
        return changed;
      },
      null,
      null,
    );
    return this;
  }

  /* ------------------------------------------------------------------ */
  /* Rendering / lifecycle                                               */
  /* ------------------------------------------------------------------ */

  /** Full re-render: rebuild the visible list and the label. */
  render(): this {
    this.renderList();
    this.renderLabelOnly();
    emit(this.element, EVENTS.rendered);
    return this;
  }

  /** Re-read the `<select>`, rebuild the model, and re-render. */
  refresh(): this {
    this.multipleFlag = isMultiple(this.element);
    this.model = normalizeSelect(this.element, this.opts);
    this.viewItems = this.query ? filterModel(this.model, this.query, this.opts) : this.model;
    this.wrapper.classList.toggle(CLASS.multiple, this.multipleFlag);
    this.render();
    this.engine.update();
    emit(this.element, EVENTS.refreshed);
    return this;
  }

  show(): this {
    this.engine.show();
    return this;
  }

  hide(): this {
    this.engine.close();
    return this;
  }

  toggle(): this {
    this.engine.toggle();
    return this;
  }

  setButtonClass(classNames: string, mode: 'replace' | 'add' | 'remove' = 'replace'): this {
    const parts = classNames.split(/\s+/).filter(Boolean);
    if (mode === 'add') {
      this.toggleBtn.classList.add(...parts);
    } else if (mode === 'remove') {
      this.toggleBtn.classList.remove(...parts);
    } else {
      const previous = this.opts.buttonClass.split(/\s+/).filter(Boolean);
      if (previous.length) this.toggleBtn.classList.remove(...previous);
      this.toggleBtn.classList.add(...parts);
      this.opts = { ...this.opts, buttonClass: classNames };
    }
    return this;
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.notifyTimer) clearTimeout(this.notifyTimer);
    if (this.scrollRaf != null) cancelAnimationFrame(this.scrollRaf);
    this.engine.destroy();
    for (const dispose of this.disposers) dispose();
    this.disposers = [];

    const select = this.element;
    select.classList.remove(CLASS.native);
    select.removeAttribute('tabindex');
    select.removeAttribute('aria-hidden');
    this.wrapper.parentNode?.insertBefore(select, this.wrapper);
    this.wrapper.remove();
  }

  /* ------------------------------------------------------------------ */
  /* Internals                                                           */
  /* ------------------------------------------------------------------ */

  private buildItemElement(item: Item): HTMLLIElement {
    switch (item.type) {
      case 'option':
        return renderOption(item, this.opts, this.idPrefix);
      case 'optgroup-label':
        return renderGroupLabel(item, this.opts);
      case 'divider':
        return renderDivider();
    }
  }

  /** Whether the current view should be windowed (large list or a `source`). */
  private get isVirtualView(): boolean {
    return this.opts.source != null || isVirtual(this.viewItems.length, this.opts.virtualScroll);
  }

  private renderList(): void {
    this.liByIndex.clear();
    this.activePos = -1;
    (this.searchInput ?? this.menu)?.removeAttribute('aria-activedescendant');
    empty(this.list);
    this.list.style.removeProperty('padding-top');
    this.list.style.removeProperty('padding-bottom');

    if (this.query && !hasResults(this.viewItems)) {
      this.list.appendChild(renderNoResults(this.query, this.opts));
      return;
    }

    if (this.isVirtualView && this.itemSizes) {
      this.renderWindow();
      return;
    }

    // Full render (non-virtual, or virtual before item sizes are measured).
    for (const item of this.viewItems) {
      const li = this.buildItemElement(item);
      if (item.type === 'option') this.liByIndex.set(item.index, li);
      this.list.appendChild(li);
    }
  }

  /** Render only the visible window of items, with spacer padding on the list. */
  private renderWindow(): void {
    const sizes = this.itemSizes!;
    const heights = this.viewItems.map((item) =>
      item.type === 'option'
        ? sizes.option
        : item.type === 'optgroup-label'
          ? sizes.group
          : sizes.divider,
    );
    const table = buildPositionTable(heights);
    const win = computeWindow({
      count: this.viewItems.length,
      table,
      scrollTop: this.inner.scrollTop,
      chunkSize: this.opts.chunkSize,
    });

    this.liByIndex.clear();
    empty(this.list);
    this.list.style.paddingTop = `${win.padTop}px`;
    this.list.style.paddingBottom = `${win.padBottom}px`;

    for (let i = win.start; i < win.end; i += 1) {
      const item = this.viewItems[i]!;
      const li = this.buildItemElement(item);
      if (item.type === 'option') this.liByIndex.set(item.index, li);
      this.list.appendChild(li);
    }
  }

  /** Measure representative row heights once the menu is laid out. */
  private measureSizes(): void {
    if (this.itemSizes || this.inner.offsetParent === null) return;
    const sample = el('ul', { class: CLASS.list });
    const optionLi = el('li', { class: CLASS.item }, [
      el('span', { class: CLASS.option, text: 'X' }),
    ]);
    const groupLi = el('li', { class: CLASS.group }, [
      el('span', { class: CLASS.groupLabel, text: 'X' }),
    ]);
    const dividerLi = el('li', { class: CLASS.divider });
    sample.append(optionLi, groupLi, dividerLi);
    this.inner.appendChild(sample);
    this.itemSizes = {
      option: optionLi.offsetHeight || 32,
      group: groupLi.offsetHeight || 28,
      divider: dividerLi.offsetHeight || 9,
    };
    sample.remove();
  }

  private onScroll(): void {
    this.maybeLoadMore();
    if (!this.engine.isOpen || !this.isVirtualView || !this.itemSizes) return;
    if (this.scrollRaf != null) return;
    this.scrollRaf = requestAnimationFrame(() => {
      this.scrollRaf = null;
      this.renderWindow();
    });
  }

  /** Fetch the next source page when scrolled near the bottom. */
  private maybeLoadMore(): void {
    if (!this.sourceCtl || !this.sourceCtl.hasMore || this.sourceCtl.loading) return;
    if (this.query && this.opts.source?.search && this.sourceCtl.mode !== 'search') return;
    const el = this.inner;
    const threshold = (this.itemSizes?.option ?? 32) * 3;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - threshold) {
      this.sourceCtl.loadMore(() => this.onSourceMore());
    }
  }

  private renderLabelOnly(): void {
    const label = renderLabel(this.model, this.opts, this.multipleFlag);
    empty(this.labelEl);
    this.labelEl.appendChild(label.node);
    this.wrapper.classList.toggle(CLASS.placeholder, label.isPlaceholder);
    this.wrapper.classList.toggle(CLASS.hasValue, !label.isPlaceholder);
    this.toggleBtn.title = label.text;
    this.toggleBtn.setAttribute('aria-label', label.text);
  }

  /** Update only the selected/aria state of rendered items + the label. */
  private refreshSelectionUI(): void {
    for (const [index, li] of this.liByIndex) {
      const item = this.optionAt(index);
      if (!item) continue;
      li.classList.toggle(CLASS.itemSelected, item.selected);
      li.setAttribute('aria-selected', item.selected ? 'true' : 'false');
    }
    this.renderLabelOnly();
  }

  private applyChange(
    mutate: () => boolean,
    clickedIndex: number | null,
    isSelected: boolean | null,
  ): void {
    const previousValue = getValue(this.model, this.multipleFlag);
    const changed = mutate();
    if (!changed) return;

    if (this.sourceCtl) this.syncSourceSelection();
    this.dispatchNativeChange();
    this.refreshSelectionUI();
    emit<ChangeDetail>(this.element, EVENTS.change, {
      value: getValue(this.model, this.multipleFlag),
      previousValue,
      clickedIndex,
      isSelected,
    });
  }

  private dispatchNativeChange(): void {
    if (this.applyingChange) return;
    this.applyingChange = true;
    this.element.dispatchEvent(new Event('change', { bubbles: true }));
    this.applyingChange = false;
  }
}

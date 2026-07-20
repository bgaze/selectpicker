/**
 * The Selectpicker class — constructor, DOM scaffold, public API and wiring.
 *
 * Owns the generated UI (toggle + menu), delegates positioning/open/close to the
 * dropdown engine (§2.3), and renders via render.ts. Search, keyboard navigation,
 * sheet mode and source/pagination are layered in across the rest of Phase 2.
 */
import { CLASS } from './classes';
import { normalizeSelect } from './data';
import { resolveOptions } from './defaults';
import { emit } from './events';
import { DropdownEngine } from './positioning';
import { buildItems, renderLabel } from './render';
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
  Item,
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
  private engine!: DropdownEngine;

  /** Rendered `<li>` aligned 1:1 with `model`. */
  private lis: HTMLLIElement[] = [];
  private disposers: Array<() => void> = [];
  private applyingChange = false;
  private destroyed = false;

  constructor(element: HTMLSelectElement, options: Options = {}) {
    this.element = element;
    this.opts = resolveOptions(options);
    this.multipleFlag = isMultiple(element);
    this.model = normalizeSelect(element, this.opts);
    this.idPrefix = element.id ? `${element.id}-sp` : `sp-${(instanceCounter += 1)}`;

    this.mount();
    this.render();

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

    // Keep the native select for form submission; take it out of the a11y tree.
    select.classList.add(CLASS.native);
    select.setAttribute('tabindex', '-1');
    select.setAttribute('aria-hidden', 'true');
    this.wrapper.appendChild(select);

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

    this.list = el('ul', {
      class: CLASS.list,
      attrs: { role: 'listbox', 'aria-multiselectable': this.multipleFlag ? 'true' : null },
    });
    this.inner = el('div', { class: CLASS.inner }, [this.list]);
    this.menu = el('div', {
      class: CLASS.menu,
      attrs: { id: `${this.idPrefix}-menu`, tabindex: '-1' },
    });
    this.menu.append(this.inner);
    this.menu.style.display = 'none';

    this.wrapper.append(this.toggleBtn, this.menu);

    this.engine = new DropdownEngine({
      wrapper: this.wrapper,
      reference: this.toggleBtn,
      floating: this.menu,
      inner: this.inner,
      options: this.opts,
      callbacks: {
        beforeOpen: () =>
          !emit(this.element, EVENTS.show, undefined, { cancelable: true }).defaultPrevented,
        onOpened: () => {
          this.menu.focus();
          emit(this.element, EVENTS.shown);
        },
        beforeClose: () =>
          !emit(this.element, EVENTS.hide, undefined, { cancelable: true }).defaultPrevented,
        onClosed: () => emit(this.element, EVENTS.hidden),
      },
    });

    this.disposers.push(
      on(this.toggleBtn, 'click', () => {
        if (!this.toggleBtn.disabled) this.engine.toggle();
      }),
      on(this.list, 'click', (event) => this.onListClick(event)),
    );
  }

  private onListClick(event: Event): void {
    const li = (event.target as Element).closest(`.${CLASS.item}`);
    if (!li) return;
    const index = Number((li as HTMLElement).dataset.index);
    const item = this.optionAt(index);
    if (!item || item.disabled) return;

    const willSelect = !item.selected;
    this.applyChange(() => toggleAt(this.model, index, this.multipleFlag), index, willSelect);

    if (!this.multipleFlag) {
      this.engine.close();
      this.toggleBtn.focus();
    }
  }

  private optionAt(index: number): OptionItem | undefined {
    return this.model.find((i): i is OptionItem => i.type === 'option' && i.index === index);
  }

  /* ------------------------------------------------------------------ */
  /* Selection                                                           */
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

  /* ------------------------------------------------------------------ */
  /* Rendering / lifecycle                                               */
  /* ------------------------------------------------------------------ */

  /** Full re-render: rebuild the list and the label. */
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
    const previous = this.opts.buttonClass;
    if (mode === 'add') {
      this.toggleBtn.classList.add(...classNames.split(/\s+/).filter(Boolean));
    } else if (mode === 'remove') {
      this.toggleBtn.classList.remove(...classNames.split(/\s+/).filter(Boolean));
    } else {
      if (previous) this.toggleBtn.classList.remove(...previous.split(/\s+/).filter(Boolean));
      this.toggleBtn.classList.add(...classNames.split(/\s+/).filter(Boolean));
      this.opts = { ...this.opts, buttonClass: classNames };
    }
    return this;
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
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

  private renderList(): void {
    this.lis = buildItems(this.model, this.opts, this.idPrefix);
    empty(this.list);
    for (const li of this.lis) this.list.appendChild(li);
  }

  private renderLabelOnly(): void {
    const label = renderLabel(this.model, this.opts, this.multipleFlag);
    empty(this.labelEl);
    this.labelEl.appendChild(label.node);
    this.wrapper.classList.toggle(CLASS.placeholder, label.isPlaceholder);
    this.toggleBtn.title = label.text;
    this.toggleBtn.setAttribute('aria-label', label.text);
  }

  /** Update only the selected/aria state of existing list items + the label. */
  private refreshSelectionUI(): void {
    this.model.forEach((item, i) => {
      if (item.type !== 'option') return;
      const li = this.lis[i];
      if (!li) return;
      li.classList.toggle(CLASS.itemSelected, item.selected);
      li.setAttribute('aria-selected', item.selected ? 'true' : 'false');
    });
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

  /** Currently selected option items (excludes disabled when `hideDisabled`). */
  get selectedItems(): OptionItem[] {
    return getSelectedItems(this.model, this.opts.hideDisabled);
  }
}

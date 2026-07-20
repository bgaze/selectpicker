/**
 * The Selectpicker class — constructor + public API surface.
 *
 * Phase 1 wires options, the normalized model, selection state and events. The
 * DOM-facing methods (rendering, the dropdown engine, sheet mode) are stubbed
 * here and implemented across Phase 2; their signatures are stable.
 */
import { normalizeSelect } from './data';
import { resolveOptions } from './defaults';
import { emit } from './events';
import { deselectAll, getValue, isMultiple, selectAll, setValue } from './state';
import { EVENTS } from './types';
import type { ChangeDetail, Item, Options, ResolvedOptions, SelectionValue } from './types';

export class Selectpicker {
  readonly element: HTMLSelectElement;

  private opts: ResolvedOptions;
  private model: Item[];
  private multipleFlag: boolean;
  private applyingChange = false;
  private destroyed = false;

  constructor(element: HTMLSelectElement, options: Options = {}) {
    this.element = element;
    this.opts = resolveOptions(options);
    this.multipleFlag = isMultiple(element);
    this.model = normalizeSelect(element, this.opts);

    // Announce readiness on a microtask so listeners attached right after
    // `new Selectpicker()` still catch it.
    queueMicrotask(() => {
      if (!this.destroyed) emit(this.element, EVENTS.ready);
    });
  }

  /** The fully-resolved options in effect. */
  get options(): Readonly<ResolvedOptions> {
    return this.opts;
  }

  /** Whether the backing select is a multiple select. */
  get multiple(): boolean {
    return this.multipleFlag;
  }

  /** The normalized item model (read-only view). */
  get items(): readonly Item[] {
    return this.model;
  }

  /* ------------------------------------------------------------------ */
  /* Selection                                                           */
  /* ------------------------------------------------------------------ */

  /** Get the current value, or set it (and re-render). */
  val(): SelectionValue;
  val(value: SelectionValue): this;
  val(value?: SelectionValue): SelectionValue | this {
    if (arguments.length === 0) return getValue(this.model, this.multipleFlag);
    this.applyChange(() => setValue(this.model, value ?? null, this.multipleFlag), null, null);
    return this;
  }

  /** Select every enabled option (multiple selects). */
  selectAll(): this {
    this.applyChange(() => selectAll(this.model), null, null);
    return this;
  }

  /** Deselect every enabled option. */
  deselectAll(): this {
    this.applyChange(() => deselectAll(this.model), null, null);
    return this;
  }

  /* ------------------------------------------------------------------ */
  /* Rendering / lifecycle                                               */
  /* ------------------------------------------------------------------ */

  /** Re-render the button label and menu from the current model. */
  render(): this {
    // Phase 2 (§2.2) renders the DOM here.
    emit(this.element, EVENTS.rendered);
    return this;
  }

  /** Re-read the `<select>`, rebuild the model, and re-render. */
  refresh(): this {
    this.multipleFlag = isMultiple(this.element);
    this.model = normalizeSelect(this.element, this.opts);
    this.render();
    emit(this.element, EVENTS.refreshed);
    return this;
  }

  /** Open the menu. */
  show(): this {
    // Phase 2 (§2.3) opens the dropdown / sheet here.
    return this;
  }

  /** Close the menu. */
  hide(): this {
    // Phase 2 (§2.3).
    return this;
  }

  /** Toggle the menu open/closed. */
  toggle(): this {
    // Phase 2 (§2.3).
    return this;
  }

  /** Add/replace/remove extra class(es) on the toggle button. */
  setButtonClass(_classNames: string, _mode: 'replace' | 'add' | 'remove' = 'replace'): this {
    // Phase 2 (§2.2).
    return this;
  }

  /** Tear down the instance, restoring the original `<select>`. */
  destroy(): void {
    // Phase 2 (§2.6) removes generated DOM and listeners.
    this.destroyed = true;
  }

  /* ------------------------------------------------------------------ */
  /* Internals                                                           */
  /* ------------------------------------------------------------------ */

  /**
   * Run a selection mutation, and if it changed anything: dispatch a native
   * `change`, re-render, and emit `selectpicker:change` with before/after values.
   */
  private applyChange(
    mutate: () => boolean,
    clickedIndex: number | null,
    isSelected: boolean | null,
  ): void {
    const previousValue = getValue(this.model, this.multipleFlag);
    const changed = mutate();
    if (!changed) return;

    this.dispatchNativeChange();
    this.render();
    emit<ChangeDetail>(this.element, EVENTS.change, {
      value: getValue(this.model, this.multipleFlag),
      previousValue,
      clickedIndex,
      isSelected,
    });
  }

  /** Fire a native `change` on the `<select>` (guarded against re-entrancy). */
  private dispatchNativeChange(): void {
    if (this.applyingChange) return;
    this.applyingChange = true;
    this.element.dispatchEvent(new Event('change', { bubbles: true }));
    this.applyingChange = false;
  }
}

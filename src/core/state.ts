/**
 * Selection state: the current value(s), get/set, and select-all/deselect-all.
 * The item model's `selected` flag is the source of truth and is mirrored onto
 * the backing `<option>` (when DOM-backed) so form submission stays correct.
 * Pure logic over the normalized model — no rendering.
 */
import { optionItems } from './data';
import type { Item, OptionItem, SelectionValue } from './types';

/** Whether the backing select allows multiple selection. */
export function isMultiple(select: HTMLSelectElement): boolean {
  return select.multiple;
}

/** Mirror an option item's `selected` flag onto its backing `<option>`. */
function mirror(item: OptionItem): void {
  if (item.element) item.element.selected = item.selected;
}

/** Set an option item's selection, mirroring to the DOM. Returns whether it changed. */
export function setSelected(item: OptionItem, selected: boolean): boolean {
  if (item.selected === selected) return false;
  item.selected = selected;
  mirror(item);
  return true;
}

/** Selected option items, optionally excluding disabled ones. */
export function getSelectedItems(items: Item[], hideDisabled = false): OptionItem[] {
  return optionItems(items).filter((item) => item.selected && !(hideDisabled && item.disabled));
}

/**
 * Current value: an array of selected values for a multiple select, or the last
 * selected value (`null` when nothing is selected) for a single select.
 */
export function getValue(items: Item[], multiple: boolean): SelectionValue {
  const selected = optionItems(items).filter((item) => item.selected);
  if (multiple) return selected.map((item) => item.value);
  const last = selected[selected.length - 1];
  return last ? last.value : null;
}

/** Normalize a value argument to a set of string values. */
function toValueSet(value: SelectionValue): Set<string> {
  if (value == null) return new Set();
  return new Set(Array.isArray(value) ? value : [value]);
}

/**
 * Set the selection to `value`. For a single select, only the first matching
 * option is selected. Returns whether the selection changed.
 */
export function setValue(items: Item[], value: SelectionValue, multiple: boolean): boolean {
  const wanted = toValueSet(value);
  let changed = false;
  let singleTaken = false;

  for (const item of optionItems(items)) {
    let next = wanted.has(item.value);
    if (next && !multiple) {
      // Single select: keep only the first match.
      next = !singleTaken;
      if (next) singleTaken = true;
    }
    changed = setSelected(item, next) || changed;
  }

  return changed;
}

/** Select every enabled option (multiple selects). Returns whether anything changed. */
export function selectAll(items: Item[]): boolean {
  let changed = false;
  for (const item of optionItems(items)) {
    if (!item.disabled) changed = setSelected(item, true) || changed;
  }
  return changed;
}

/** Deselect every enabled option. Returns whether anything changed. */
export function deselectAll(items: Item[]): boolean {
  let changed = false;
  for (const item of optionItems(items)) {
    if (!item.disabled) changed = setSelected(item, false) || changed;
  }
  return changed;
}

/**
 * Toggle a single option (by model index). For a single select this deselects
 * every other option first. Returns whether the selection changed.
 */
export function toggleAt(items: Item[], index: number, multiple: boolean): boolean {
  const target = items.find(
    (item): item is OptionItem => item.type === 'option' && item.index === index,
  );
  if (!target || target.disabled) return false;

  if (!multiple) {
    const wantSelected = !target.selected;
    let changed = false;
    for (const item of optionItems(items)) {
      changed = setSelected(item, item === target ? wantSelected : false) || changed;
    }
    return changed;
  }

  return setSelected(target, !target.selected);
}

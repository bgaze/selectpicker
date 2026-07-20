/**
 * Data normalization: turn a `<select>` tree (or a `source` array) into a single
 * flat, ordered list of items. Optgroups are flattened linearly into a header row,
 * their options, and surrounding dividers — the shape the renderer and virtual
 * scroller consume. Pure logic, no rendering.
 */
import type {
  DividerItem,
  GroupLabelItem,
  Item,
  OptionItem,
  ResolvedOptions,
  SourceItem,
} from './types';

/** `data-*` reader. */
function attr(el: Element, name: string): string | null {
  return el.getAttribute(name);
}

function nonEmpty(value: string | null | undefined): string | null {
  return value != null && value !== '' ? value : null;
}

/** Whether a `<option>`/`<optgroup>` is hidden from the model. */
function isHidden(el: HTMLElement): boolean {
  if (el.hidden) return true;
  if (el.getAttribute('data-hidden') === 'true') return true;
  return /display:\s*none/i.test(el.getAttribute('style') ?? '');
}

/** Whether an item is excluded from the model given the current options. */
function isExcluded(el: HTMLOptionElement | HTMLOptGroupElement, hideDisabled: boolean): boolean {
  return isHidden(el) || (hideDisabled && el.disabled);
}

/**
 * A raw item carries everything except its final `index`, which is assigned by
 * {@link finalize} after dividers are collapsed.
 */
type RawItem =
  Omit<OptionItem, 'index'> | Omit<GroupLabelItem, 'index'> | Omit<DividerItem, 'index'>;

function optionFromElement(
  el: HTMLOptionElement,
  optId: number | null,
  groupDisabled: boolean,
): Omit<OptionItem, 'index'> {
  const text = (el.textContent ?? '').trim();
  const content = nonEmpty(attr(el, 'data-content'));
  return {
    type: 'option',
    value: el.value,
    text,
    display: content ?? text,
    title: nonEmpty(attr(el, 'data-title') ?? el.title),
    subtext: nonEmpty(attr(el, 'data-subtext')),
    icon: nonEmpty(attr(el, 'data-icon')),
    content,
    tokens: nonEmpty(attr(el, 'data-tokens')),
    className: nonEmpty(el.className),
    inlineStyle: nonEmpty(el.style.cssText),
    disabled: el.disabled || groupDisabled,
    selected: el.selected,
    optId,
    element: el,
  };
}

function dividerRaw(optId: number | null): Omit<DividerItem, 'index'> {
  return { type: 'divider', optId };
}

/**
 * Collapse dividers (no leading, trailing or back-to-back) and assign final
 * indices offset by `startIndex` (so appended pages keep growing indices).
 */
function finalize(raw: RawItem[], startIndex: number): Item[] {
  const kept: RawItem[] = [];
  for (const item of raw) {
    if (item.type === 'divider') {
      const prev = kept[kept.length - 1];
      if (!prev || prev.type === 'divider') continue;
    }
    kept.push(item);
  }
  while (kept.length && kept[kept.length - 1]!.type === 'divider') kept.pop();

  return kept.map((item, i) => ({ ...item, index: startIndex + i }));
}

/* -------------------------------------------------------------------------- */
/* From a <select> element                                                     */
/* -------------------------------------------------------------------------- */

/** Normalize the live `<select>` DOM into the flat item model. */
export function normalizeSelect(
  select: HTMLSelectElement,
  options: ResolvedOptions,
  startIndex = 0,
): Item[] {
  const { hideDisabled } = options;
  const raw: RawItem[] = [];
  let optId = 0;

  for (const child of Array.from(select.children)) {
    if (child instanceof HTMLOptGroupElement) {
      if (isExcluded(child, hideDisabled)) continue;
      const groupDisabled = child.disabled;
      const groupId = optId++;
      const groupOptions: Array<Omit<OptionItem, 'index'>> = [];
      for (const opt of Array.from(child.children)) {
        if (opt instanceof HTMLOptionElement && !isExcluded(opt, hideDisabled)) {
          groupOptions.push(optionFromElement(opt, groupId, groupDisabled));
        }
      }
      if (groupOptions.length === 0) continue;

      const maxAttr = attr(child, 'data-max-options');
      const maxOptions = maxAttr != null && maxAttr !== '' ? Number(maxAttr) : false;

      raw.push(dividerRaw(groupId));
      raw.push({
        type: 'optgroup-label',
        optId: groupId,
        display: child.label,
        subtext: nonEmpty(attr(child, 'data-subtext')),
        icon: nonEmpty(attr(child, 'data-icon')),
        className: nonEmpty(child.className),
        disabled: groupDisabled,
        maxOptions: Number.isNaN(maxOptions) ? false : maxOptions,
      } satisfies Omit<GroupLabelItem, 'index'>);
      raw.push(...groupOptions);
      raw.push(dividerRaw(groupId));
    } else if (child instanceof HTMLOptionElement) {
      if (isExcluded(child, hideDisabled)) continue;
      if (attr(child, 'data-divider') === 'true') {
        raw.push(dividerRaw(null));
      } else {
        raw.push(optionFromElement(child, null, false));
      }
    }
  }

  return finalize(raw, startIndex);
}

/* -------------------------------------------------------------------------- */
/* From a `source` array                                                       */
/* -------------------------------------------------------------------------- */

function optionFromSource(
  item: SourceItem,
  optId: number | null,
  groupDisabled: boolean,
): Omit<OptionItem, 'index'> {
  const text = item.text ?? item.value ?? '';
  const content = nonEmpty(item.content);
  return {
    type: 'option',
    value: item.value ?? text,
    text,
    display: content ?? text,
    title: nonEmpty(item.title),
    subtext: nonEmpty(item.subtext),
    icon: nonEmpty(item.icon),
    content,
    tokens: nonEmpty(item.tokens),
    className: nonEmpty(item.className),
    inlineStyle: null,
    disabled: Boolean(item.disabled) || groupDisabled,
    selected: Boolean(item.selected),
    optId,
    element: null,
  };
}

function isSourceHidden(item: SourceItem, hideDisabled: boolean): boolean {
  return Boolean(item.hidden) || (hideDisabled && Boolean(item.disabled));
}

/** Normalize a `source` data array into the flat item model. */
export function normalizeSource(
  items: SourceItem[],
  options: ResolvedOptions,
  startIndex = 0,
): Item[] {
  const { hideDisabled } = options;
  const raw: RawItem[] = [];
  let optId = 0;

  for (const item of items) {
    if (Array.isArray(item.children)) {
      if (isSourceHidden(item, hideDisabled)) continue;
      const groupDisabled = Boolean(item.disabled);
      const groupId = optId++;
      const groupOptions = item.children
        .filter((child) => !isSourceHidden(child, hideDisabled))
        .map((child) => optionFromSource(child, groupId, groupDisabled));
      if (groupOptions.length === 0) continue;

      raw.push(dividerRaw(groupId));
      raw.push({
        type: 'optgroup-label',
        optId: groupId,
        display: item.text ?? item.value ?? '',
        subtext: nonEmpty(item.subtext),
        icon: nonEmpty(item.icon),
        className: nonEmpty(item.className),
        disabled: groupDisabled,
        maxOptions: typeof item.maxOptions === 'number' ? item.maxOptions : false,
      } satisfies Omit<GroupLabelItem, 'index'>);
      raw.push(...groupOptions);
      raw.push(dividerRaw(groupId));
    } else if (item.divider) {
      raw.push(dividerRaw(null));
    } else {
      if (isSourceHidden(item, hideDisabled)) continue;
      raw.push(optionFromSource(item, null, false));
    }
  }

  return finalize(raw, startIndex);
}

/* -------------------------------------------------------------------------- */
/* Model helpers                                                               */
/* -------------------------------------------------------------------------- */

/** All selectable options in the model. */
export function optionItems(items: Item[]): OptionItem[] {
  return items.filter((item): item is OptionItem => item.type === 'option');
}

/** Count of options eligible for selection (enabled, non-divider). */
export function selectableCount(items: Item[]): number {
  return optionItems(items).filter((item) => !item.disabled).length;
}

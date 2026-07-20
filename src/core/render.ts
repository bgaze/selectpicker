/**
 * Rendering: builds the button label (per `selectedTextFormat`) and the menu
 * list items (option / group header / divider / no-results). Produces DOM; the
 * dropdown engine and virtual scroller consume it. Pure with respect to state.
 */
import { CLASS } from './classes';
import { selectableCount } from './data';
import { sanitize } from './sanitizer';
import { getSelectedItems } from './state';
import type { GroupLabelItem, Item, OptionItem, ResolvedOptions } from './types';
import { el } from '../dom/helpers';

/** Replace `{0}`/`{1}` tokens in a template string. */
function fillTokens(template: string, ...values: Array<string | number>): string {
  return template.replace(/\{(\d+)\}/g, (match, i: string) => {
    const value = values[Number(i)];
    return value == null ? match : String(value);
  });
}

/** Sanitize custom content HTML unless sanitization is disabled. */
function renderContent(html: string, options: ResolvedOptions): string {
  if (!options.sanitize) return html;
  return sanitize(html, options.whiteList, options.sanitizeFn);
}

/** Build an icon span (`iconBase` prepended), or null when there is no icon. */
function iconNode(icon: string | null, options: ResolvedOptions): HTMLElement | null {
  if (!icon) return null;
  return el('span', {
    class: [CLASS.icon, options.iconBase || false, icon],
    attrs: { 'aria-hidden': true },
  });
}

/** The inner content of an option (`<span class="sp__option">…`). */
function optionInner(item: OptionItem, options: ResolvedOptions): HTMLElement {
  const inner = el('span', { class: CLASS.option });

  if (item.content) {
    inner.innerHTML = renderContent(item.content, options);
    return inner;
  }

  const icon = iconNode(item.icon, options);
  if (icon) inner.append(icon);
  inner.append(document.createTextNode(item.text));
  if (item.subtext) inner.append(el('small', { class: CLASS.subtext, text: item.subtext }));
  return inner;
}

/** Build the `<li>` for a single option. */
export function renderOption(
  item: OptionItem,
  options: ResolvedOptions,
  idPrefix: string,
): HTMLLIElement {
  const li = el('li', {
    class: [
      CLASS.item,
      item.selected && CLASS.itemSelected,
      item.disabled && CLASS.itemDisabled,
      item.className || false,
    ],
    attrs: {
      role: 'option',
      id: `${idPrefix}-${item.index}`,
      'aria-selected': item.selected ? 'true' : 'false',
      'aria-disabled': item.disabled ? 'true' : null,
      'data-index': item.index,
    },
  });
  if (item.inlineStyle) li.setAttribute('style', item.inlineStyle);
  li.append(optionInner(item, options));
  return li;
}

/** Build the `<li>` for an optgroup header. */
export function renderGroupLabel(item: GroupLabelItem, options: ResolvedOptions): HTMLLIElement {
  const li = el('li', {
    class: [CLASS.group, item.className || false],
    attrs: { role: 'presentation' },
  });
  const label = el('span', { class: CLASS.groupLabel });
  const icon = iconNode(item.icon, options);
  if (icon) label.append(icon);
  label.append(document.createTextNode(item.display));
  if (item.subtext) label.append(el('small', { class: CLASS.subtext, text: item.subtext }));
  li.append(label);
  return li;
}

/** Build the `<li>` for a divider. */
export function renderDivider(): HTMLLIElement {
  return el('li', { class: CLASS.divider, attrs: { role: 'separator' } });
}

/** Build the "no results" `<li>` for a search that matched nothing. */
export function renderNoResults(query: string, options: ResolvedOptions): HTMLLIElement {
  return el('li', {
    class: CLASS.noResults,
    text: fillTokens(options.noResultsText, `"${query}"`),
  });
}

/** Build every `<li>` for the model, in order. */
export function buildItems(
  items: Item[],
  options: ResolvedOptions,
  idPrefix: string,
): HTMLLIElement[] {
  return items.map((item) => {
    switch (item.type) {
      case 'option':
        return renderOption(item, options, idPrefix);
      case 'optgroup-label':
        return renderGroupLabel(item, options);
      case 'divider':
        return renderDivider();
    }
  });
}

/** Maximum number of values listed in the button label before eliding with `…`. */
const LABEL_VALUE_CAP = 50;

export interface LabelResult {
  /** The label content to place inside `.sp__label`. */
  node: DocumentFragment;
  /** Plain-text form, for the button's native tooltip / aria-label. */
  text: string;
  /** Whether the placeholder is being shown (nothing selected / static). */
  isPlaceholder: boolean;
}

function placeholderLabel(options: ResolvedOptions): LabelResult {
  const fragment = document.createDocumentFragment();
  fragment.append(document.createTextNode(options.placeholder));
  return { node: fragment, text: options.placeholder, isPlaceholder: true };
}

/** One value entry inside the label (single-select shows subtext; multiple does not). */
function labelEntry(item: OptionItem, options: ResolvedOptions, multiple: boolean): Node {
  if (item.title) return document.createTextNode(item.title);

  if (item.content && options.showContent) {
    const span = el('span', { html: renderContent(item.content, options) });
    return span;
  }

  const span = el('span');
  const icon = options.showIcon ? iconNode(item.icon, options) : null;
  if (icon) span.append(icon);
  span.append(document.createTextNode(item.text));
  if (item.subtext && options.showSubtext && !multiple) {
    span.append(el('small', { class: CLASS.subtext, text: item.subtext }));
  }
  return span;
}

/**
 * Compute the button label for the current selection, honoring
 * `selectedTextFormat` (`values` / `count` / `static`).
 */
export function renderLabel(
  items: Item[],
  options: ResolvedOptions,
  multiple: boolean,
): LabelResult {
  if (options.selectedTextFormat === 'static') return placeholderLabel(options);

  const selected = getSelectedItems(items, options.hideDisabled);
  if (selected.length === 0) return placeholderLabel(options);

  if (options.selectedTextFormat === 'count' && selected.length > options.countThreshold) {
    const total = selectableCount(items);
    const text =
      typeof options.countText === 'function'
        ? options.countText(selected.length, total)
        : fillTokens(options.countText, selected.length, total);
    const fragment = document.createDocumentFragment();
    fragment.append(document.createTextNode(text));
    return { node: fragment, text, isPlaceholder: false };
  }

  const fragment = document.createDocumentFragment();
  const shown = selected.slice(0, LABEL_VALUE_CAP);
  shown.forEach((item, i) => {
    if (i > 0) fragment.append(document.createTextNode(options.separator));
    fragment.append(labelEntry(item, options, multiple));
  });
  if (selected.length > LABEL_VALUE_CAP)
    fragment.append(document.createTextNode(`${options.separator}…`));

  return { node: fragment, text: (fragment.textContent ?? '').trim(), isPlaceholder: false };
}

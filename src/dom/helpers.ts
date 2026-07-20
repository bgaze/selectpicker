/**
 * Micro DOM helpers replacing the jQuery utilities the legacy plugin relied on.
 * Small, dependency-free, and tree-shakeable.
 */

export type AttrValue = string | number | boolean | null | undefined;

export interface ElProps {
  class?: string | Array<string | false | null | undefined>;
  text?: string;
  html?: string;
  attrs?: Record<string, AttrValue>;
  dataset?: Record<string, string>;
  on?: Record<string, EventListener>;
}

/** Normalize a class value (string or list) into a clean class string. */
export function classString(value: string | Array<string | false | null | undefined>): string {
  const parts = Array.isArray(value) ? value : value.split(/\s+/);
  return parts.filter((c): c is string => Boolean(c)).join(' ');
}

/**
 * Create an element with class/attrs/text/html/listeners and optional children.
 * `text` is set safely (textContent); `html` is inserted raw (caller sanitizes).
 */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: ElProps = {},
  children: Array<Node | string> = [],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);

  if (props.class != null) {
    const cls = classString(props.class);
    if (cls) node.className = cls;
  }
  if (props.attrs) {
    for (const [name, value] of Object.entries(props.attrs)) {
      if (value == null || value === false) continue;
      node.setAttribute(name, value === true ? '' : String(value));
    }
  }
  if (props.dataset) {
    for (const [key, value] of Object.entries(props.dataset)) node.dataset[key] = value;
  }
  if (props.text != null) node.textContent = props.text;
  if (props.html != null) node.innerHTML = props.html;
  if (props.on) {
    for (const [type, handler] of Object.entries(props.on)) node.addEventListener(type, handler);
  }
  for (const child of children) {
    node.append(typeof child === 'string' ? document.createTextNode(child) : child);
  }

  return node;
}

/** Toggle a class, optionally forcing on/off. Returns the resulting presence. */
export function toggleClass(node: Element, cls: string, force?: boolean): boolean {
  return node.classList.toggle(cls, force);
}

/** Remove all children of a node. */
export function empty(node: Node): void {
  while (node.firstChild) node.removeChild(node.firstChild);
}

/**
 * Add a listener and return a disposer that removes it. Simplifies teardown of
 * the many listeners the component attaches.
 */
export function on<T extends EventTarget>(
  target: T,
  type: string,
  handler: EventListener,
  options?: AddEventListenerOptions | boolean,
): () => void {
  target.addEventListener(type, handler, options);
  return () => target.removeEventListener(type, handler, options);
}

/** Query all matching elements as a real array. */
export function qsa<E extends Element = Element>(root: ParentNode, selector: string): E[] {
  return Array.from(root.querySelectorAll<E>(selector));
}

const ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escape a string for safe insertion as HTML text. */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => ESCAPE_MAP[ch] ?? ch);
}

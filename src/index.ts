/**
 * @bgaze/selectpicker — single entry point.
 *
 * Exports the `Selectpicker` class and auto-initializes every `.selectpicker`
 * on DOM ready. The real component lands across phases 1–3; this entry is the
 * stable public surface (class + auto-init) the rest of the library plugs into.
 */

export const VERSION = '0.0.0';

/**
 * Minimal placeholder instance. Constructor/options/API are defined in Phase 1
 * (§1.1 fixes the public surface); rendering and interaction follow in Phase 2.
 */
export class Selectpicker {
  readonly element: HTMLSelectElement;
  readonly options: Readonly<Record<string, unknown>>;

  constructor(element: HTMLSelectElement, options: Record<string, unknown> = {}) {
    this.element = element;
    this.options = { ...options };
  }
}

/** Auto-initialize every `select.selectpicker` that is not yet enhanced. */
export function autoInit(root: ParentNode = document): Selectpicker[] {
  const instances: Selectpicker[] = [];
  for (const el of root.querySelectorAll<HTMLSelectElement>('select.selectpicker')) {
    instances.push(new Selectpicker(el));
  }
  return instances;
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => autoInit(), { once: true });
  } else {
    autoInit();
  }
}

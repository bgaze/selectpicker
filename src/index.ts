/**
 * @bgaze/selectpicker — single entry point.
 *
 * Exports the `Selectpicker` class and auto-initializes every `select.selectpicker`
 * on DOM ready.
 */
import { CLASS } from './core/classes';
import { Selectpicker } from './core/selectpicker';

export const VERSION = '0.0.0';

export { Selectpicker };
export type * from './core/types';

/**
 * Auto-initialize every `select.selectpicker` that is not yet enhanced. Selects
 * already enhanced (their native element carries the `sp__native` class) are
 * skipped, so calling this repeatedly — or alongside the built-in DOM-ready
 * init — never double-wraps.
 */
export function autoInit(root: ParentNode = document): Selectpicker[] {
  const instances: Selectpicker[] = [];
  for (const el of root.querySelectorAll<HTMLSelectElement>(
    `select.selectpicker:not(.${CLASS.native})`,
  )) {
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

/**
 * @bgaze/selectpicker — single entry point.
 *
 * Exports the `Selectpicker` class and auto-initializes every `select.selectpicker`
 * on DOM ready.
 */
import { Selectpicker } from './core/selectpicker';

export const VERSION = '0.0.0';

export { Selectpicker };
export type * from './core/types';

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

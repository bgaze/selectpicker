/**
 * CustomEvent emitter. All events are namespaced `selectpicker:*` and dispatched
 * on the original `<select>`, with their payload in `event.detail`.
 */
import type { EventName } from './types';

export interface EmitOptions {
  /** Whether listeners can `preventDefault()` (e.g. to veto opening). */
  cancelable?: boolean;
  /** Whether the event bubbles (enables delegation). Defaults to `true`. */
  bubbles?: boolean;
}

/**
 * Dispatch a namespaced CustomEvent on `target` and return it, so callers can
 * inspect `defaultPrevented` for cancelable events.
 */
export function emit<D = undefined>(
  target: EventTarget,
  name: EventName,
  detail?: D,
  options: EmitOptions = {},
): CustomEvent<D> {
  const event = new CustomEvent<D>(name, {
    detail: detail as D,
    bubbles: options.bubbles ?? true,
    cancelable: options.cancelable ?? false,
  });
  target.dispatchEvent(event);
  return event;
}

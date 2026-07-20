/**
 * The dropdown engine: owns open/close/toggle, positioning (Floating UI:
 * offset/flip/shift/size), outside-click and Escape. `flip` supersedes drop-up
 * autodetection, `size` caps the menu height to the viewport, `shift` keeps it
 * on-screen. Sheet mode (§2.3bis) short-circuits Floating UI.
 */
import {
  autoUpdate,
  computePosition,
  flip,
  offset as offsetMw,
  shift,
  size,
} from '@floating-ui/dom';
import { CLASS } from './classes';
import type { ResolvedOptions, ViewportPadding } from './types';
import { on } from '../dom/helpers';

export interface EngineCallbacks {
  /** Fired before opening; return false to veto. */
  beforeOpen?: () => boolean;
  onOpen?: () => void;
  onOpened?: () => void;
  /** Fired before closing; return false to veto. */
  beforeClose?: () => boolean;
  onClose?: () => void;
  onClosed?: () => void;
}

export interface EngineConfig {
  wrapper: HTMLElement;
  reference: HTMLElement;
  floating: HTMLElement;
  /** The scroll container whose max-height the `size` middleware caps. */
  inner: HTMLElement;
  options: ResolvedOptions;
  callbacks: EngineCallbacks;
}

/** Normalize `viewportPadding` into Floating UI's padding shape. */
function toPadding(
  padding: ViewportPadding,
): number | { top: number; right: number; bottom: number; left: number } {
  if (typeof padding === 'number') return padding;
  const [top, right, bottom, left] = padding;
  return { top, right, bottom, left };
}

export class DropdownEngine {
  private cfg: EngineConfig;
  private open = false;
  private cleanupAutoUpdate: (() => void) | null = null;
  private disposers: Array<() => void> = [];

  constructor(config: EngineConfig) {
    this.cfg = config;
  }

  get isOpen(): boolean {
    return this.open;
  }

  toggle(): void {
    if (this.open) this.close();
    else this.show();
  }

  show(): void {
    if (this.open) return;
    if (this.cfg.callbacks.beforeOpen?.() === false) return;
    this.open = true;

    const { wrapper, floating, reference } = this.cfg;
    this.mountFloating();
    floating.style.display = '';
    wrapper.classList.add(CLASS.open);
    reference.setAttribute('aria-expanded', 'true');

    this.cfg.callbacks.onOpen?.();
    this.startPositioning();
    this.bindDismiss();
    this.cfg.callbacks.onOpened?.();
  }

  close(): void {
    if (!this.open) return;
    if (this.cfg.callbacks.beforeClose?.() === false) return;
    this.open = false;

    const { wrapper, floating, reference } = this.cfg;
    this.stopPositioning();
    this.unbindDismiss();
    floating.style.display = 'none';
    wrapper.classList.remove(CLASS.open);
    reference.setAttribute('aria-expanded', 'false');

    this.cfg.callbacks.onClose?.();
    this.cfg.callbacks.onClosed?.();
  }

  /** Reposition now (e.g. after the list size changes). */
  update(): void {
    if (this.open) void this.position();
  }

  destroy(): void {
    this.stopPositioning();
    this.unbindDismiss();
    this.open = false;
  }

  /* ------------------------------------------------------------------ */

  private mountFloating(): void {
    const { options, floating, wrapper } = this.cfg;
    const container = options.container;
    if (container) {
      const target = typeof container === 'string' ? document.querySelector(container) : container;
      if (target && floating.parentElement !== target) target.appendChild(floating);
    } else if (floating.parentElement !== wrapper) {
      wrapper.appendChild(floating);
    }
  }

  private startPositioning(): void {
    const { reference, floating } = this.cfg;
    this.cleanupAutoUpdate = autoUpdate(reference, floating, () => void this.position());
  }

  private stopPositioning(): void {
    this.cleanupAutoUpdate?.();
    this.cleanupAutoUpdate = null;
  }

  private async position(): Promise<void> {
    const { reference, floating, inner, options } = this.cfg;
    const padding = toPadding(options.viewportPadding);

    const { x, y, placement } = await computePosition(reference, floating, {
      placement: options.placement,
      strategy: 'absolute',
      middleware: [
        offsetMw(options.offset),
        flip({ padding }),
        shift({ padding }),
        size({
          padding,
          apply: ({ availableHeight, rects }) => {
            if (options.size !== false) {
              inner.style.maxHeight = `${Math.max(0, availableHeight)}px`;
            } else {
              inner.style.removeProperty('max-height');
            }
            floating.style.setProperty('--sp-reference-width', `${rects.reference.width}px`);
          },
        }),
      ],
    });

    Object.assign(floating.style, { position: 'absolute', left: `${x}px`, top: `${y}px` });
    floating.dataset.placement = placement;
  }

  private bindDismiss(): void {
    const onPointerDown = (event: Event) => {
      const target = event.target as Node;
      if (!this.cfg.wrapper.contains(target) && !this.cfg.floating.contains(target)) this.close();
    };
    const onKeyDown = (event: Event) => {
      if ((event as KeyboardEvent).key === 'Escape') {
        event.preventDefault();
        this.close();
        this.cfg.reference.focus();
      }
    };
    this.disposers.push(
      on(document, 'pointerdown', onPointerDown, true),
      on(document, 'keydown', onKeyDown, true),
    );
  }

  private unbindDismiss(): void {
    for (const dispose of this.disposers) dispose();
    this.disposers = [];
  }
}

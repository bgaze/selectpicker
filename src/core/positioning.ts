/**
 * The dropdown engine: owns open/close/toggle and presentation. Two modes:
 *
 * - **dropdown**: Floating UI (offset/flip/shift/size) anchors the menu to the
 *   toggle. `flip` supersedes drop-up autodetection, `size` caps the height to the
 *   viewport, `shift` keeps it on-screen.
 * - **sheet** (§2.3bis, mobile): short-circuits Floating UI and presents the menu
 *   as a full-screen modal — real backdrop, body scroll-lock, focus trap, close on
 *   backdrop-tap/Escape. Chosen by `responsive` via matchMedia; switches live on
 *   resize/rotation even while open.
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
import { el, on } from '../dom/helpers';

export interface EngineCallbacks {
  beforeOpen?: () => boolean;
  onOpen?: () => void;
  onOpened?: () => void;
  beforeClose?: () => boolean;
  onClose?: () => void;
  onClosed?: () => void;
}

export interface EngineConfig {
  wrapper: HTMLElement;
  reference: HTMLElement;
  floating: HTMLElement;
  inner: HTMLElement;
  options: ResolvedOptions;
  callbacks: EngineCallbacks;
}

type Mode = 'dropdown' | 'sheet';

const FOCUSABLE = 'a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])';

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
  private mode: Mode = 'dropdown';
  private cleanupAutoUpdate: (() => void) | null = null;
  private disposers: Array<() => void> = [];
  private mql: MediaQueryList | null = null;
  private mqlDispose: (() => void) | null = null;
  private backdrop: HTMLElement | null = null;
  private prevBodyOverflow = '';

  constructor(config: EngineConfig) {
    this.cfg = config;
    this.setupResponsive();
  }

  get isOpen(): boolean {
    return this.open;
  }

  get isSheet(): boolean {
    return this.open && this.mode === 'sheet';
  }

  toggle(): void {
    if (this.open) this.close();
    else this.show();
  }

  show(): void {
    if (this.open) return;
    if (this.cfg.callbacks.beforeOpen?.() === false) return;
    this.open = true;
    this.mode = this.computeMode();

    const { wrapper, reference } = this.cfg;
    wrapper.classList.add(CLASS.open);
    reference.setAttribute('aria-expanded', 'true');
    this.cfg.callbacks.onOpen?.();

    this.present();
    this.bindDismiss();
    this.cfg.callbacks.onOpened?.();
  }

  close(): void {
    if (!this.open) return;
    if (this.cfg.callbacks.beforeClose?.() === false) return;
    this.open = false;

    const { wrapper, reference } = this.cfg;
    this.unbindDismiss();
    this.unpresent();
    wrapper.classList.remove(CLASS.open);
    reference.setAttribute('aria-expanded', 'false');

    this.cfg.callbacks.onClose?.();
    this.cfg.callbacks.onClosed?.();
  }

  /** Reposition now (dropdown mode only). */
  update(): void {
    if (this.open && this.mode === 'dropdown') void this.position();
  }

  destroy(): void {
    this.unbindDismiss();
    if (this.open) this.unpresent();
    this.mqlDispose?.();
    this.open = false;
  }

  /* ------------------------------------------------------------------ */
  /* Responsive mode                                                     */
  /* ------------------------------------------------------------------ */

  private setupResponsive(): void {
    if (this.cfg.options.responsive !== 'auto') return;
    if (typeof matchMedia !== 'function') return;
    this.mql = matchMedia(`(max-width: ${this.cfg.options.responsiveBreakpoint})`);
    const handler = () => this.onMediaChange();
    this.mql.addEventListener('change', handler);
    this.mqlDispose = () => this.mql?.removeEventListener('change', handler);
  }

  private computeMode(): Mode {
    const { responsive } = this.cfg.options;
    if (responsive === true) return 'sheet';
    if (responsive === false) return 'dropdown';
    return this.mql?.matches ? 'sheet' : 'dropdown';
  }

  /** Switch presentation live if the breakpoint is crossed while open. */
  private onMediaChange(): void {
    if (!this.open) return;
    const next = this.computeMode();
    if (next === this.mode) return;
    this.unbindDismiss();
    this.unpresent();
    this.mode = next;
    this.present();
    this.bindDismiss();
  }

  /* ------------------------------------------------------------------ */
  /* Presentation                                                        */
  /* ------------------------------------------------------------------ */

  private present(): void {
    if (this.mode === 'sheet') this.presentSheet();
    else this.presentDropdown();
  }

  private unpresent(): void {
    if (this.mode === 'sheet') this.unpresentSheet();
    else this.unpresentDropdown();
    this.cfg.floating.style.display = 'none';
  }

  private presentDropdown(): void {
    const { options, floating, wrapper } = this.cfg;
    const container = options.container;
    if (container) {
      const target = typeof container === 'string' ? document.querySelector(container) : container;
      if (target && floating.parentElement !== target) target.appendChild(floating);
    } else if (floating.parentElement !== wrapper) {
      wrapper.appendChild(floating);
    }
    floating.style.display = '';
    this.startPositioning();
  }

  private unpresentDropdown(): void {
    this.stopPositioning();
  }

  private presentSheet(): void {
    const { wrapper, floating, inner } = this.cfg;
    wrapper.classList.add(CLASS.sheet);

    this.backdrop = el('div', { class: CLASS.backdrop });
    document.body.appendChild(this.backdrop);
    document.body.appendChild(floating);

    inner.style.removeProperty('max-height');
    floating.style.position = '';
    floating.style.removeProperty('left');
    floating.style.removeProperty('top');
    floating.style.display = '';
    floating.dataset.presentation = 'sheet';

    this.prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }

  private unpresentSheet(): void {
    const { wrapper, floating } = this.cfg;
    wrapper.classList.remove(CLASS.sheet);
    this.backdrop?.remove();
    this.backdrop = null;
    document.body.style.overflow = this.prevBodyOverflow;
    delete floating.dataset.presentation;
    // Return the menu to the wrapper for the next (dropdown) open.
    if (floating.parentElement !== wrapper) wrapper.appendChild(floating);
  }

  /* ------------------------------------------------------------------ */
  /* Dropdown positioning                                                */
  /* ------------------------------------------------------------------ */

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

  /* ------------------------------------------------------------------ */
  /* Dismiss + focus trap                                                */
  /* ------------------------------------------------------------------ */

  private bindDismiss(): void {
    const onKeyDown = (event: Event) => {
      const ke = event as KeyboardEvent;
      if (ke.key === 'Escape') {
        event.preventDefault();
        this.close();
        this.cfg.reference.focus();
      } else if (ke.key === 'Tab' && this.mode === 'sheet') {
        this.trapFocus(ke);
      }
    };
    this.disposers.push(on(document, 'keydown', onKeyDown, true));

    if (this.mode === 'sheet') {
      if (this.backdrop) this.disposers.push(on(this.backdrop, 'click', () => this.close()));
    } else {
      const onPointerDown = (event: Event) => {
        const target = event.target as Node;
        if (!this.cfg.wrapper.contains(target) && !this.cfg.floating.contains(target)) this.close();
      };
      this.disposers.push(on(document, 'pointerdown', onPointerDown, true));
    }
  }

  private unbindDismiss(): void {
    for (const dispose of this.disposers) dispose();
    this.disposers = [];
  }

  private trapFocus(event: KeyboardEvent): void {
    const focusables = Array.from(this.cfg.floating.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (focusables.length === 0) return;
    const first = focusables[0]!;
    const last = focusables[focusables.length - 1]!;
    const active = document.activeElement;

    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }
}

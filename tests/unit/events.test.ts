import { describe, expect, it, vi } from 'vitest';
import { emit } from '../../src/core/events';
import { EVENTS } from '../../src/core/types';

describe('emit', () => {
  it('dispatches a namespaced CustomEvent with detail', () => {
    const target = document.createElement('select');
    const handler = vi.fn();
    target.addEventListener(EVENTS.change, handler);

    const event = emit(target, EVENTS.change, {
      value: 'x',
      previousValue: null,
      clickedIndex: 1,
      isSelected: true,
    });

    expect(handler).toHaveBeenCalledTimes(1);
    expect(event.type).toBe('selectpicker:change');
    expect(event.detail).toEqual({
      value: 'x',
      previousValue: null,
      clickedIndex: 1,
      isSelected: true,
    });
  });

  it('bubbles by default (enables delegation)', () => {
    const parent = document.createElement('div');
    const target = document.createElement('select');
    parent.appendChild(target);
    const handler = vi.fn();
    parent.addEventListener(EVENTS.shown, handler);

    emit(target, EVENTS.shown);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('is not cancelable unless requested', () => {
    const target = document.createElement('select');
    expect(emit(target, EVENTS.hide).cancelable).toBe(false);
    expect(emit(target, EVENTS.hide, undefined, { cancelable: true }).cancelable).toBe(true);
  });

  it('reflects preventDefault on cancelable events', () => {
    const target = document.createElement('select');
    target.addEventListener(EVENTS.show, (e) => e.preventDefault());
    const event = emit(target, EVENTS.show, undefined, { cancelable: true });
    expect(event.defaultPrevented).toBe(true);
  });
});

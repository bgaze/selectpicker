// Test-only globals set by e2e fixtures to signal readiness/state to the runner.
import type { Selectpicker } from '../../src/core/selectpicker';

declare global {
  interface Window {
    __selectpicker_ready?: number;
    Selectpicker: typeof Selectpicker;
    picker: Selectpicker;
    pickers?: Record<string, Selectpicker>;
    maxReached?: number;
    fetched?: number;
  }
}

export {};
